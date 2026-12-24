import { readFile, writeFile } from "node:fs/promises";
import { Data, Resource, NtExecutable, NtExecutableResource } from "resedit";

export async function embedIcon(path, version) {
  const { IconGroupEntry } = Resource;
  const { icons } = Data.IconFile.from(await readFile("branding/selida.ico"));
  const images = icons.map(({ data }) => data);
  // Only modify the staged copy. Selida's portable build is unsigned.
  const exe = NtExecutable.from(await readFile(path), { ignoreCert: true });
  const resources = NtExecutableResource.from(exe);
  const groups = IconGroupEntry.fromEntries(resources.entries);
  if (!groups.length) groups.push({ id: 1, lang: 1033 });
  for (const { id, lang } of groups) {
    IconGroupEntry.replaceIconsForResource(resources.entries, id, lang, images);
  }
  for (const info of Resource.VersionInfo.fromEntries(resources.entries)) {
    for (const lang of info.getAllLanguagesForStringValues()) {
      info.setStringValues(lang, {
        FileDescription: "Selida",
        ProductName: "Selida",
        InternalName: "Selida",
        OriginalFilename: "Selida.exe",
        CompanyName: "Selida",
      });
      info.setFileVersion(version, lang.lang);
      info.setProductVersion(version, lang.lang);
    }
    info.outputToResourceEntries(resources.entries);
  }
  resources.outputResource(exe);
  await writeFile(path, new Uint8Array(exe.generate()));

  // Verify every resolution in the saved executable before recording update hashes.
  const saved = NtExecutableResource.from(
    NtExecutable.from(await readFile(path)),
  );
  const result = IconGroupEntry.fromEntries(saved.entries);
  if (result.length !== groups.length) throw Error("Missing Selida icon group");
  for (const group of result) {
    const actual = group.getIconItemsFromEntries(saved.entries);
    if (
      actual.length !== images.length ||
      actual.some(
        (item, i) =>
          !item.isRaw() ||
          !Buffer.from(item.bin).equals(Buffer.from(images[i].bin)),
      )
    )
      throw Error("Selida icon verification failed");
  }
}
