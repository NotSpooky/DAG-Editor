#!/usr/bin/env perl
# Writes backend/unicode_tables.espuki: the Unicode properties that backend/unicode.espuki needs, from the data that
# comes with Perl. Run it again to take the tables of a newer version of Unicode.
#
#   perl scripts/generate_unicode_tables.pl > backend/unicode_tables.espuki
use strict; use warnings; use utf8; use feature 'unicode_strings';
use Unicode::UCD qw(prop_invmap prop_value_aliases);
binmode STDOUT, ':encoding(UTF-8)';

my $last_code_point = 0x10FFFF;

# The ranges [first, last, value] of a property, without the ones of a value that stands for the absence of it.
sub ranges {
  my ($property, $absent) = @_;
  my ($starts, $values) = prop_invmap($property);
  my @ranges;
  for my $index (0 .. $#$starts) {
    my $last = $index < $#$starts ? $starts->[$index + 1] - 1 : $last_code_point;
    my ($start, $name) = ($starts->[$index], $values->[$index]);
    # Perl splits some values of Word_Break, and joins the spaces that never break a line to the other ones.
    my @parts = $name eq 'Perl_Tailored_HSpace'
      ? map { [$_, $_, chr($_) =~ /(?!\p{Line_Break=Glue})\p{Space_Separator}/ ? 'WSegSpace' : $absent] } $start .. $last
      : ([$start, $last, $name =~ /^ExtPict_(\w+)/ ? $1 : (prop_value_aliases($property, $name))[0]]);
    for my $part (grep { $_->[2] ne $absent } @parts) {
      if (@ranges && $ranges[-1][2] eq $part->[2] && $ranges[-1][1] + 1 == $part->[0]) { $ranges[-1][1] = $part->[1] }
      else { push @ranges, $part }
    }
  }
  return @ranges;
}

# The characters that match a pattern, as ranges with one value.
sub matching {
  my ($pattern, $value) = @_;
  my @ranges;
  for my $code (0 .. $last_code_point) {
    next if $code >= 0xD800 && $code <= 0xDFFF;
    next unless chr($code) =~ $pattern;
    if (@ranges && $ranges[-1][1] + 1 == $code) { $ranges[-1][1] = $code } else { push @ranges, [$code, $code, $value] }
  }
  return @ranges;
}

# The lowercase letter of each character that has one, as [first, last, distance]: runs with one distance. The
# distance is odd in the runs where capital and small letters alternate, which are ranges of one character.
sub lowercase {
  my @ranges;
  for my $code (0 .. $last_code_point) {
    next if $code >= 0xD800 && $code <= 0xDFFF;
    my $lower = lc chr $code;
    next if length $lower != 1 || ord $lower == $code;
    my $distance = ord($lower) - $code;
    if (@ranges && $ranges[-1][1] + 1 == $code && $ranges[-1][2] == $distance) { $ranges[-1][1] = $code }
    else { push @ranges, [$code, $code, $distance] }
  }
  return @ranges;
}

sub table {
  my ($name, $documentation, @ranges) = @_;
  my ($line, @lines) = ('');
  for my $entry (map { join ' ', @$_ } @ranges) {
    if (length($line) + length($entry) > 100) { push @lines, $line; $line = '' }
    $line .= ($line eq '' ? '' : ',') . $entry;
  }
  push @lines, $line;
  print "\n# $documentation\ncore {$name} (List of U8String) {\n  [\n", join(",\n", map { "    \"$_\"" } @lines), "\n  ]\n}.\n";
}

my $version = Unicode::UCD::UnicodeVersion();
print <<"HEADER";
# Tables of Unicode $version for backend/unicode.espuki. scripts/generate_unicode_tables.pl writes this file.
# Each text has ranges of code points with a comma between each two: the first one, the last one and a value.
HEADER
table('grapheme ranges', 'Grapheme_Cluster_Break, without LV and LVT, which are a rule and not a table.',
  grep { $_->[2] !~ /^LVT?$/ } ranges('Grapheme_Cluster_Break', 'XX'));
table('word ranges', 'Word_Break.', ranges('Word_Break', 'XX'));
table('sentence ranges', 'Sentence_Break.', ranges('Sentence_Break', 'XX'));
table('pictograph ranges', 'Extended_Pictographic.', matching(qr/\p{Extended_Pictographic}/, 'Yes'));
table('letter and number ranges', 'Letters and numbers (the general categories L and N).', matching(qr/[\p{L}\p{N}]/, 'Yes'));
table('lowercase ranges', 'How far the lowercase letter is from each character that has one.', lowercase());
