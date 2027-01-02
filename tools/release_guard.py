#!/usr/bin/env python3
"""Read-only stable-release gate. Inspect the complete committed Git tree, not a diff.

Run the trusted copy in develop against an explicitly approved candidate commit
or a staged tree object (`git write-tree`). Unknown paths/modes fail closed.
No pushes, worktree changes, remote calls or automatic cleaning.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

# Actual static PWA: index CORE + sw SHELL + manifest icons, local launchers.
RUNTIME = frozenset({
    "index.html", "reset.html", "manifest.webmanifest", "sw.js",
    "style.css", "style-add.css", "icon.svg", "icon-192.png", "icon-512.png",
    *(f"data{i}.js" for i in range(1, 6)),
    *(f"app{i}.js" for i in range(1, 8)),
    "ui-layout-editor.js", "ui-dock.js", "ui-create.js",
    "pako.min.js", "jsQR.min.js", "campaign-public.js", "net.js", "party.js",
    "serve.py", "start.bat",
})
# b266+ actual client demo is a root runtime module, not cloud/ server sources.
# b276: exactly seven client-only ESM modules needed by the finance demo.
# cloud/yandex, proof runners, tests and arbitrary cloud/ entries remain forbidden.
FINANCE_RUNTIME = frozenset({
    "cloud/contract.mjs", "cloud/finance.mjs", "cloud/session.mjs",
    "cloud/outbox.mjs", "cloud/mock-provider.mjs", "cloud/financial-guard.mjs",
    "cloud/financial-demo.mjs",
})
FINANCE_277_RUNTIME = FINANCE_RUNTIME | {"cloud/financial-fixtures.mjs"}
WIZARD_RUNTIME = frozenset({"cloud/provisioning-wizard.mjs","cloud/provisioning-fixtures.mjs"})
DEMO_280_RUNTIME = frozenset({"cloud/runtime-boundary.js","cloud/runtime-game.mjs","cloud/runtime-paging.mjs"})
GEN_284_RUNTIME = frozenset({"generators.js"})
OPTIONAL_RUNTIME = GEN_284_RUNTIME | frozenset({"cloud-connect.js"}) | FINANCE_277_RUNTIME | WIZARD_RUNTIME | DEMO_280_RUNTIME
USER_DOCS = frozenset({"README.md", "LICENSE", "DISCLAIMER.md", "HISTORY.md", ".gitignore"})
REQUIRED = RUNTIME | {"README.md", "LICENSE", "DISCLAIMER.md"}
ALLOW = RUNTIME | OPTIONAL_RUNTIME | USER_DOCS
HISTORICAL = re.compile(r"TEST_b[0-9]+[^/]*\.md$", re.I)

# Conservative signatures only; never print matched bytes. This is a backstop,
# not a general secret scanner (manual review of new/changed content is mandatory).
SECRET_SIGNATURES = (
    ("private-key PEM", re.compile(rb"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----")),
    ("GitHub token", re.compile(rb"(?<![A-Za-z0-9_])(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})")),
    ("AWS access-key ID", re.compile(rb"(?<![A-Z0-9])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Z0-9])")),
    ("Yandex OAuth/IAM token", re.compile(rb"(?<![A-Za-z0-9_])(?:y0_[A-Za-z0-9_-]{30,}|t1\.[A-Za-z0-9_-]{40,}\.[A-Za-z0-9_-]{20,})")),
    ("literal credential assignment", re.compile(
        rb"""(?i)(?:api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|private[_-]?key|password)\s*["']?\s*[:=]\s*["'][A-Za-z0-9_+/=.-]{32,}["']"""
    )),
)


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args], stderr=subprocess.PIPE)


def tree_entries(repo, ref):
    tree = git(repo, "rev-parse", "--verify", "--end-of-options", ref + "^{tree}").decode().strip()
    entries = {}
    for entry in git(repo, "ls-tree", "-r", "-z", "--full-tree", tree).split(b"\0"):
        if not entry:
            continue
        meta, raw = entry.split(b"\t", 1)
        mode, kind, oid = meta.decode("ascii").split()
        path = raw.decode("utf-8", "surrogateescape")
        if path in entries:
            raise ValueError("duplicate tree path")
        entries[path] = (mode, kind, oid)
    return tree, entries


def literal_array(text, name):
    """Match the current literal loader/precache arrays; fail closed if changed."""
    match = re.search(r"\bvar\s+" + name + r"\s*=\s*\[([^\]]*)\]\s*;", text, re.S)
    if not match:
        raise ValueError("missing literal " + name)
    body = match.group(1).strip()
    if not body:
        return set()
    parts = body.split(",")
    result = set()
    for part in parts:
        match = re.fullmatch(r"""\s*(['"])([^'"]+)\1\s*""", part)
        if not match:
            raise ValueError("unsupported " + name + " entry")
        name_ = match.group(2).removeprefix("./")
        if not name_ or name_ in result:
            raise ValueError("empty or duplicate array entry")
        result.add(name_)
    return result


def inspect(repo, ref):
    tree, entries = tree_entries(repo, ref)
    errors = []
    present = set(entries)
    contents = {}
    for name in sorted(present):
        mode, kind, oid = entries[name]
        if name not in ALLOW:
            reason = "historical/service TEST report" if HISTORICAL.fullmatch(PurePosixPath(name).name) else "not in release allowlist"
            errors.append(f"{name!r}: {reason}")
            continue
        if mode not in {"100644", "100755"} or kind != "blob":
            errors.append(f"{name!r}: not a regular Git blob")
            continue
        data = git(repo, "cat-file", "blob", oid)
        contents[name] = data
        for label, signature in SECRET_SIGNATURES:
            if signature.search(data):
                errors.append(f"{name!r}: possible secret ({label}); inspect privately")
    for name in sorted(REQUIRED - present):
        errors.append(f"{name!r}: missing required runtime/user file")
    build = None
    try:
        index = contents["index.html"].decode("utf-8-sig")
        sw = contents["sw.js"].decode("utf-8-sig")
        builds = re.findall(r"\bvar\s+BUILD\s*=\s*['\"]?(\d+)['\"]?\s*;", index)
        caches = re.findall(r"\bvar\s+CACHE\s*=\s*['\"]swdeluxe(\d+)['\"]\s*;", sw)
        if len(builds) != 1 or builds != caches:
            errors.append("BUILD/CACHE mismatch or unknown format")
        else:
            build = int(builds[0])
        core = literal_array(index, "CORE")
        patches = literal_array(index, "PATCHES")
        shell = literal_array(sw, "SHELL")
        manifest = json.loads(contents["manifest.webmanifest"])
        manifest_paths = {i["src"].removeprefix("./") for i in manifest["icons"]}
        manifest_paths.add(manifest["start_url"].removeprefix("./"))
        for dep in sorted(core | patches | shell | manifest_paths):
            if dep not in (RUNTIME | OPTIONAL_RUNTIME) or dep not in contents:
                errors.append(f"{dep!r}: unavailable/disallowed runtime dependency")
        if not (core | patches | manifest_paths | {"index.html", "reset.html", "manifest.webmanifest", "style.css", "style-add.css"}) <= shell:
            errors.append("loader/manifest dependencies missing from service-worker SHELL")
        if build is not None and build >= 266 and not ("cloud-connect.js" in core and "cloud-connect.js" in shell):
            errors.append("b266+ requires cloud-connect.js in loader and precache")
        if build is not None and build >= 284:
            if not GEN_284_RUNTIME <= core or not GEN_284_RUNTIME <= shell or not GEN_284_RUNTIME <= present:
                errors.append("b284+ requires local generators in loader and precache")
        elif GEN_284_RUNTIME & present:
            errors.append("b284 generators present in earlier build")
        if build is not None and build >= 276:
            required_finance = FINANCE_277_RUNTIME if build >= 277 else FINANCE_RUNTIME
            if (FINANCE_277_RUNTIME - required_finance) & present:
                errors.append("b277-only finance module in earlier build")
            if not required_finance <= shell or not required_finance <= present:
                errors.append("b276+ finance ESM dependencies missing from release projection or SHELL")
            if required_finance & (core | patches):
                errors.append("finance ESM must not be loaded as classic CORE/PATCHES")
            app6 = contents["app6.js"].decode("utf-8-sig")
            if "import('./cloud/financial-demo.mjs')" not in app6:
                errors.append("b276+ missing finance demo lazy entry")
            # Verify known static relative imports of the exact approved modules.
            for path in sorted(required_finance & present):
                source = contents[path].decode("utf-8-sig")
                for target in re.findall(r"""\bfrom\s+['"]([^'"]+)['"]""", source):
                    resolved = "cloud/" + target.removeprefix("./")
                    if not target.startswith("./") or resolved not in required_finance or resolved not in shell:
                        errors.append(f"{path!r}: unapproved finance ESM import")
        elif build is not None and FINANCE_277_RUNTIME & present:
            errors.append("finance demo modules are approved only for b276+")
        if build is not None and build >= 278:
            if not WIZARD_RUNTIME <= shell or not WIZARD_RUNTIME <= present:
                errors.append("b278+ wizard ESM dependencies missing from release projection or SHELL")
            if WIZARD_RUNTIME & (core | patches):
                errors.append("wizard ESM must not be loaded as classic CORE/PATCHES")
            if "import('./cloud/provisioning-wizard.mjs')" not in contents["app6.js"].decode("utf-8-sig"):
                errors.append("b278+ missing wizard lazy entry")
            for path in sorted(WIZARD_RUNTIME & present):
                for target in re.findall(r"""\bfrom\s+['"]([^'"]+)['"]""", contents[path].decode("utf-8-sig")):
                    if not target.startswith("./") or "cloud/" + target.removeprefix("./") not in WIZARD_RUNTIME:
                        errors.append("unapproved wizard ESM import")
        elif WIZARD_RUNTIME & present:
            errors.append("wizard modules are approved only for b278+")
        if build is not None and build >= 280:
            if not DEMO_280_RUNTIME <= shell or not DEMO_280_RUNTIME <= present:
                errors.append("b280+ local demo client modules missing from release projection or SHELL")
            if DEMO_280_RUNTIME & (core | patches):
                errors.append("local demo client must not load in ordinary CORE/PATCHES")
            if "SW_DEMO_REQUIRED" not in index or "SW_DEMO_BOOT" not in index:
                errors.append("b280+ explicit local bootstrap gate missing")
            allowed_demo=DEMO_280_RUNTIME|{"cloud/contract.mjs"}
            for path in sorted(DEMO_280_RUNTIME & present):
                source=contents[path].decode("utf-8-sig")
                imports=re.findall(r"""\bfrom\s+['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)""",source)
                for a,b in imports:
                    target=a or b
                    if not target.startswith("./") or "cloud/"+target.removeprefix("./") not in allowed_demo:
                        errors.append("unapproved b280 local demo client import")
        elif DEMO_280_RUNTIME & present:
            errors.append("local demo client modules are approved only for b280+")

    except (KeyError, TypeError, ValueError, UnicodeError, AttributeError):
        # Never echo arbitrary content from candidate files.
        errors.append("runtime metadata unreadable or loader format changed")
    # Future release README should not retain links to omitted service files.
    if "README.md" in contents:
        try:
            readme = contents["README.md"].decode("utf-8-sig")
            for target in re.findall(r"\]\(([^)\s]+)\)", readme):
                url = urlsplit(target)
                if url.scheme or url.netloc or not url.path:
                    continue
                path = unquote(url.path).removeprefix("./")
                if path not in present:
                    errors.append("README: unresolved relative link (review locally)")
        except (ValueError, UnicodeError):
            errors.append("README: malformed link/text")
    return tree, len(entries), build, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", help="explicit candidate Git commit/tree SHA")
    parser.add_argument("--repo", default=".", help="repository containing the candidate")
    parser.add_argument("--expected-build", type=int, required=True, help="owner-approved build number")
    args = parser.parse_args()
    # Do not silently use moving branch names; exact immutable SHA only.
    if not re.fullmatch(r"[a-fA-F0-9]{40}|[a-fA-F0-9]{64}", args.candidate):
        parser.error("candidate must be a full Git object SHA")
    try:
        tree, count, build, errors = inspect(args.repo, args.candidate)
    except (subprocess.CalledProcessError, ValueError, OSError):
        print("FAIL: cannot read candidate Git tree", file=sys.stderr)
        return 2
    if build != args.expected_build:
        errors.append(f"expected b{args.expected_build}, found {build!r}")
    for error in errors:
        print("FAIL:", error, file=sys.stderr)
    print(f"{'FAIL' if errors else 'PASS'} tree={tree} files={count} build={build} errors={len(errors)}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
