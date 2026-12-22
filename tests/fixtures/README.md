# CBR regression fixtures

These small archives contain only generated test data. The PNG files come from the exported `images` in `tests/books.ts`. Archive creation used the Linux RAR command-line tools from Debian. Neither the tools nor any third-party comic pages are bundled.

- `solid4.cbr` was created with RAR 6.23 using `rar a -ma4 -s -m5 -md1m solid4.rar 10.png 2.png 1.png`.
- `solid5.cbr` was created with RAR 7.11 using `rar a -s -m5 -md1m solid5.rar 10.png 2.png 1.png`.
- `locked.cbr` and `hidden.cbr` contain 1.png with RAR 7.11 data and header encryption respectively. Both use the test password `fixture`.
- `partial.cbr` is the first 2 KiB volume from `rar a -v2k multi.rar 1.png data.bin` with 10,000 random padding bytes in data.bin.

The generated RAR files were renamed with the CBR extension. In both solid archives 7-Zip reports one block and later members depend on earlier data. The core tests compare each decoded page in natural reading order to the original bytes.

`pages.7z` is a solid 7z archive made from the same three generated PNG files with 7-Zip 26.06 using `7zz a -t7z -mx3 pages.7z 10.png 1.png 2.png`. Tests copy it to a temporary file with a CBR extension to exercise content detection independently of the filename.
