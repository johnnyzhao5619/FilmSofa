"""Packs dist/app into an unsigned .wgt. The same files always give the same bytes. Signing is a separate step on the owner's computer."""
import hashlib, pathlib, re, zipfile
root = pathlib.Path(__file__).resolve().parent.parent / "dist"
app = root / "app"
version = re.search(r'<widget[^>]*\sversion="([0-9.]+)"', (app / "config.xml").read_text("utf-8")).group(1)
target = root / f"FilmSofa-{version}-unsigned.wgt"
files = sorted(p for p in app.rglob("*") if p.is_file())
assert all(not p.name.startswith(".") and "signature" not in p.name for p in files), "unexpected file"
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as pack:
    for path in files:
        entry = zipfile.ZipInfo(path.relative_to(app).as_posix(), (2026, 1, 1, 0, 0, 0))
        entry.compress_type, entry.external_attr = zipfile.ZIP_DEFLATED, 0o644 << 16
        pack.writestr(entry, path.read_bytes())
digest = hashlib.sha256(target.read_bytes()).hexdigest()
target.with_suffix(".wgt.sha256").write_text(f"{digest}  {target.name}\n", "utf-8")
print(f"{target.name}  {target.stat().st_size} bytes  {digest}")
