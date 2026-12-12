/* بيحط أيقونة NEXUS وبيانات البرنامج على الـ exe من غير wine */
const fs = require('fs'), path = require('path'), ResEdit = require('resedit');
exports.default = async (ctx) => {
  if (ctx.electronPlatformName !== 'win32') return;
  const exe = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const data = fs.readFileSync(exe), e = ResEdit.NtExecutable.from(data, { ignoreCert: true }), res = ResEdit.NtExecutableResource.from(e);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, ico.icons.map((i) => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  vi.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: 'NEXUS', FileDescription: 'NEXUS', CompanyName: 'Elhouseni Group', OriginalFilename: 'NEXUS.exe', LegalCopyright: 'Elhouseni Group' });
  const [a, b, c] = ctx.packager.appInfo.version.split('.').map(Number); vi.setFileVersion(a, b, c, 0); vi.setProductVersion(a, b, c, 0); vi.outputToResourceEntries(res.entries);
  res.outputResource(e); fs.writeFileSync(exe, Buffer.from(e.generate()));
};
