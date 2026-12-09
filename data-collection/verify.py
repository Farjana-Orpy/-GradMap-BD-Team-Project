"""Validate an archived GradMap catalogue export; optional export into a NEW directory."""
import argparse
import hashlib
import json
import pathlib
import tarfile

ROOT = pathlib.Path(__file__).resolve().parent
PUBLISHED = ROOT / "published"

def require(condition, message):
    if not condition:
        raise ValueError(message)

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def verify():
    catalog = json.loads((PUBLISHED / "package-index.json").read_text(encoding="utf-8"))
    result = {}
    rows_by_uni = {}
    for package in catalog["packages"]:
        path = PUBLISHED / "packages" / package["archive"]
        require(digest(path.read_bytes()) == package["sha256"], f"Archive hash mismatch: {path.name}")
        expected = {item["path"]: item["sha256"] for item in package["files"]}
        with tarfile.open(path, "r:gz") as archive:
            names = [member.name for member in archive.getmembers()]
            require(len(names) == len(set(names)) and set(names) == set(expected), f"Unexpected archive members: {path.name}")
            for member in archive.getmembers():
                key = member.name
                pure = pathlib.PurePosixPath(key)
                require(member.isfile() and not pure.is_absolute() and ".." not in pure.parts and
                        (key.startswith("cloudflare/public/data/") or key == "data/faculty_profiles.json"),
                        f"Unsafe archive member: {key}")
                require(key not in result, f"Duplicate canonical path: {key}")
                raw = archive.extractfile(member).read()
                require(digest(raw) == expected[key], f"File hash mismatch: {key}")
                result[key] = raw
    prefix = "cloudflare/public/data/"
    manifest = json.loads(result[prefix + "manifest.json"])
    ids = set()
    for key, raw in result.items():
        if not key.startswith(prefix + "universities/"):
            continue
        detail = json.loads(raw)
        idx = json.loads(result[key.replace("/universities/", "/index/")])
        detail_ids = [item["id"] for item in detail]
        require(len(set(detail_ids)) == len(detail_ids), f"Duplicate programme ID: {key}")
        require(set(detail_ids) == {item["id"] for item in idx} and len(detail) == len(idx), f"Index mismatch: {key}")
        require(not (set(detail_ids) & ids), "Programme ID collision across universities")
        ids.update(detail_ids)
        uni = detail[0]["university"]
        require(all(item["university"] == uni for item in detail), f"Mixed university: {key}")
        rows_by_uni[uni] = len(detail)
    require(rows_by_uni == manifest["universities"], "University counts differ from manifest")
    require(len(ids) == manifest["records"], "Programme total differs from manifest")
    lookup = json.loads(result[prefix + "id_lookup.json"])
    require(set(lookup) == ids, "ID lookup differs from catalogue")
    faculty = json.loads(result[prefix + "faculty_profiles.json"])
    require(result[prefix + "faculty_profiles.json"] == result["data/faculty_profiles.json"], "Faculty copies differ")
    print(f"Verified {len(rows_by_uni)} universities, {len(ids)} programme records, {len(faculty)} faculty profiles, {len(result)} source files.")
    return result

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=pathlib.Path, help="Export verified files to a new staging directory, never directly to a live website.")
    args = parser.parse_args()
    result = verify()
    if args.export:
        args.export.mkdir(parents=True, exist_ok=False)
        for name, raw in result.items():
            target = args.export / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(raw)
        print(f"Verified files exported to {args.export}")
