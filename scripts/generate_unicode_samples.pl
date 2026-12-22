#!/usr/bin/env perl
# Writes tests/fixtures/unicode_samples.txt: random texts with the boundaries that Perl finds in them, which
# tests/unicode.espuki compares with the ones of backend/unicode.espuki.
#
#   perl scripts/generate_unicode_samples.pl > tests/fixtures/unicode_samples.txt
#
# Each line has the code points of a text, and then the positions inside it where Perl finds a boundary between two
# graphemes, two words and two sentences, with a tab between each two parts.
use strict; use warnings;

# At least one character of every class of UAX #29.
my @alphabet = map { ord } split //, "\r\n aabbZZ019.!?,;:'\"_-()";
push @alphabet, 0x85, 0x2029, 0xAD, 0x301, 0x200D, 0x200D, 0x5D0, 0x5D1, 0x30AB, 0x30AD, 0x4E00, 0x3002, 0x1F600, 0x1F469, 0x2764,
  0xFE0F, 0x1F1E6, 0x1F1E7, 0x1F1E8, 0x1100, 0x1161, 0x11A8, 0xAC00, 0xAC01, 0x600, 0x903, 0xE9, 0xC9, 0x1D400, 0x201C, 0x201D, 0x2019,
  0xE01, 0x640, 0x3000;
srand 20240229;
my @texts;
while (@texts < 4000) {
  my $text = join q{}, map { chr } map { $alphabet[rand @alphabet] } 1 .. 2 + int rand 11;
  # Perl finds no words inside several spaces, unlike the rules, which end a word at each line break. It also
  # does not look past a joiner (WB4) for the letter or digit after a mark between two of them (WB6, WB7b and WB12).
  next if $text =~ s{\r\n}{\n}gr =~ /\s[\n\r\x85\x{2029}]|[\n\r\x85\x{2029}]\s/ || $text =~ /['",;:.\x{2019}]\p{M}*\x{200D}/;
  push @texts, $text;
}
for my $text (@texts) {
  my @found = map {
    my ($pattern, @positions) = ($_);
    while ($text =~ /$pattern/g) { push @positions, pos $text if pos($text) > 0 && pos($text) < length $text }
    join ' ', @positions;
  } qr/\b{gcb}/, qr/\b{wb}/, qr/\b{sb}/;
  print join("\t", join(" ", map { ord } split //, $text), @found), "\n";
}
