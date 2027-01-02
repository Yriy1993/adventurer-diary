"""Small offline regression suite using actual Git trees; no network or app saves."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import release_guard as guard


class ReleaseGuardTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.repo = Path(self.temp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Synthetic")
        self.git("config", "user.email", "synthetic@example.invalid")
        for path in guard.REQUIRED:
            self.write(path, "synthetic\n")
        self.build(265)
        self.ref = self.commit()

    def tearDown(self):
        self.temp.cleanup()

    def git(self, *args, input=None):
        return subprocess.check_output(["git", "-C", str(self.repo), *args], input=input).decode().strip()

    def write(self, name, data):
        p = self.repo / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(data, encoding="utf-8")

    def build(self, n):
        core = {p for p in guard.RUNTIME if p.endswith(".js") and p != "sw.js"}
        if n >= 266:
            core.add("cloud-connect.js")
            self.write("cloud-connect.js", "synthetic browser module")
        def array(xs):
            return json.dumps(sorted(xs))
        shell = core | {"index.html", "reset.html", "manifest.webmanifest", "style.css", "style-add.css", "icon.svg", "icon-192.png", "icon-512.png"}
        if n >= 276:
            finance = guard.FINANCE_277_RUNTIME if n >= 277 else guard.FINANCE_RUNTIME
            shell |= finance
            for name in finance:
                self.write(name, "synthetic browser ESM")
            self.write("app6.js", "import('./cloud/financial-demo.mjs')")
        if n >= 278:
            shell |= guard.WIZARD_RUNTIME
            for name in guard.WIZARD_RUNTIME:
                self.write(name, "synthetic browser ESM")
            self.write("app6.js", "import('./cloud/financial-demo.mjs');import('./cloud/provisioning-wizard.mjs')")
        if n >= 280:
            shell |= guard.DEMO_280_RUNTIME
            for name in guard.DEMO_280_RUNTIME:self.write(name,"synthetic local client")
        if n >= 284:
            core |= guard.GEN_284_RUNTIME
            shell |= guard.GEN_284_RUNTIME
            for name in guard.GEN_284_RUNTIME: self.write(name,"synthetic local generator")
        marker=" SW_DEMO_REQUIRED; SW_DEMO_BOOT;" if n>=280 else ""
        self.write("index.html", f"var BUILD = '{n}'; var CORE = {array(core)}; var PATCHES = [];"+marker)
        self.write("sw.js", f"var CACHE = 'swdeluxe{n}'; var SHELL = {array(shell)};")
        self.write("manifest.webmanifest", json.dumps({"start_url":"./index.html","icons":[{"src":"icon.svg"}]}))
        self.write("README.md", "[Legal](DISCLAIMER.md)")

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "test fixture", "--allow-empty")
        return self.git("rev-parse", "HEAD")

    def errors(self, ref=None):
        return guard.inspect(self.repo, ref or self.git("rev-parse", "HEAD"))[-1]

    def test_positive_b265(self):
        self.assertEqual(self.errors(), [])

    def test_b284_generator_exact_dependency(self):
        self.build(284);self.commit()
        self.assertEqual(self.errors(),[])
        (self.repo/"generators.js").unlink();self.commit()
        self.assertTrue(any("generators" in e for e in self.errors()))

    def test_b283_forbids_generator(self):
        self.build(283);self.write("generators.js","synthetic");self.commit()
        self.assertTrue(any("earlier build" in e for e in self.errors()))

    def test_positive_b268_runtime_cloud_module(self):
        self.build(268)
        self.commit()
        self.assertEqual(self.errors(), [])

    def test_positive_b276_exact_finance_modules(self):
        self.build(276)
        self.commit()
        self.assertEqual(self.errors(), [])

    def test_positive_b277(self):
        self.build(277)
        self.write("cloud/financial-demo.mjs", "import {x} from './financial-fixtures.mjs'")
        self.commit()
        self.assertEqual(self.errors(), [])

    def test_b277_requires_fixture(self):
        self.build(277)
        (self.repo / "cloud/financial-fixtures.mjs").unlink()
        self.commit()
        self.assertTrue(any("finance ESM dependencies" in e for e in self.errors()))

    def test_b276_rejects_b277_fixture(self):
        self.build(276)
        self.write("cloud/financial-fixtures.mjs", "export const x=1")
        self.commit()
        self.assertTrue(any("b277-only" in e for e in self.errors()))

    def test_positive_b278(self):
        self.build(278)
        self.write("cloud/provisioning-wizard.mjs", "import {x} from './provisioning-fixtures.mjs'")
        self.commit()
        self.assertEqual(self.errors(), [])

    def test_positive_b280_local_client(self):
        self.build(280);self.commit();self.assertEqual(self.errors(), [])
    def test_b280_requires_client_precache(self):
        self.build(280);(self.repo/"cloud/runtime-game.mjs").unlink();self.commit()
        self.assertTrue(any("b280+" in e for e in self.errors()))
    def test_b280_rejects_unapproved_runtime_import_and_backend(self):
        self.build(280);self.write("cloud/runtime-game.mjs","import x from 'node:crypto';");self.write("cloud/yandex/demo_runtime.py","synthetic server");self.commit()
        self.assertTrue(any("unapproved b280" in e for e in self.errors()))
        self.assertTrue(any("cloud/yandex/demo_runtime.py" in e for e in self.errors()))
    def test_b279_rejects_b280_client(self):
        self.build(279);self.write("cloud/runtime-game.mjs","synthetic client");self.commit()
        self.assertTrue(any("approved only for b280" in e for e in self.errors()))

    def test_b278_requires_wizard_fixture(self):
        self.build(278)
        (self.repo / "cloud/provisioning-fixtures.mjs").unlink()
        self.commit()
        self.assertTrue(any("wizard ESM dependencies" in e for e in self.errors()))

    def test_b277_rejects_wizard_modules(self):
        self.build(277)
        self.write("cloud/provisioning-fixtures.mjs", "export const x=1")
        self.commit()
        self.assertTrue(any("approved only for b278" in e for e in self.errors()))

    def test_b278_rejects_python_provisioner_and_import(self):
        self.build(278)
        self.write("cloud/provisioning/lifecycle.py", "not browser runtime")
        self.write("cloud/provisioning-wizard.mjs", "import {x} from './provisioning/lifecycle.py'")
        self.commit()
        self.assertTrue(any("unapproved wizard ESM import" in e for e in self.errors()))
        self.assertTrue(any("not in release allowlist" in e for e in self.errors()))

    def test_b276_requires_finance_modules_precache(self):
        self.build(276)
        (self.repo / "cloud/contract.mjs").unlink()
        self.commit()
        self.assertTrue(any("finance ESM dependencies" in e for e in self.errors()))

    def test_b276_disallows_server_or_unapproved_import(self):
        self.build(276)
        self.write("cloud/yandex/server.py", "should not publish")
        self.write("cloud/financial-demo.mjs", "import {x} from './yandex/server.py'")
        self.commit()
        err=self.errors()
        self.assertTrue(any("not in release allowlist" in e for e in err))
        self.assertTrue(any("unapproved finance ESM import" in e for e in err))

    def test_b275_finance_modules_not_allowed(self):
        self.build(275)
        self.write("cloud/financial-demo.mjs", "not in b275")
        self.commit()
        self.assertTrue(any("approved only for b276" in e for e in self.errors()))

    def test_all_forbidden_paths_including_nested_and_suffix(self):
        for p in ("TEST_b159.md", "TEST_b203_fix1.md", "nested/TEST_b265.md",
                  "TEST_b999.md", "cloud/yandex/server.py", "diagnostics/cloudflare/test.mjs",
                  "tools/test-b168.js", "CLOUD_04C_REPORT.md", "reports/a.md", ".env",
                  "secret.json", ".github/workflows/publish.yml", "unexpected.js", "foo/README.md",
                  "STATE.md"):
            self.write(p, "synthetic")
        self.commit()
        errors = self.errors()
        self.assertEqual(len(errors), 15)
        self.assertTrue(any("nested/TEST_b265.md" in e for e in errors))

    def test_preexisting_forbidden_file_not_in_latest_diff(self):
        self.write("TEST_b159.md", "old")
        self.commit()
        self.write("README.md", "new user text")
        self.commit()
        self.assertEqual(self.git("diff", "--name-only", "HEAD^", "HEAD"), "README.md")
        self.assertTrue(any("TEST_b159.md" in e for e in self.errors()))

    def test_checks_candidate_not_worktree(self):
        self.write("TEST_b159.md", "untracked")
        self.assertEqual(self.errors(self.ref), [])
        self.commit()
        self.assertTrue(self.errors())
        self.assertEqual(self.errors(self.ref), [])

    def test_missing_runtime(self):
        (self.repo / "data3.js").unlink()
        self.commit()
        self.assertTrue(any("missing required" in e for e in self.errors()))

    def test_cache_mismatch(self):
        p = self.repo / "sw.js"
        p.write_text(p.read_text().replace("swdeluxe265", "swdeluxe264"))
        self.commit()
        self.assertTrue(any("BUILD/CACHE" in e for e in self.errors()))

    def test_missing_cloud_module_b268(self):
        self.build(268)
        (self.repo / "cloud-connect.js").unlink()
        self.commit()
        self.assertTrue(any("cloud-connect.js" in e for e in self.errors()))

    def test_missing_precache(self):
        p = self.repo / "sw.js"
        p.write_text(p.read_text().replace('"style.css", ', ""))
        self.commit()
        self.assertTrue(any("SHELL" in e for e in self.errors()))

    def test_symlink_blob_is_rejected(self):
        # Create a Git symlink entry through the index, portable across Windows.
        target = self.git("hash-object", "-w", "--stdin", input=b"app1.js")
        self.git("update-index", "--cacheinfo", f"120000,{target},app2.js")
        tree = self.git("write-tree")
        self.assertTrue(any("not a regular Git blob" in e for e in self.errors(tree)))

    def test_submodule_mode_is_rejected(self):
        self.git("update-index", "--cacheinfo", f"160000,{self.ref},app2.js")
        self.assertTrue(any("not a regular Git blob" in e for e in self.errors(self.git("write-tree"))))

    def test_literal_secret_is_rejected_without_printing_value(self):
        sample = "ghp_" + "Z" * 36
        self.write("app1.js", 'const token="' + sample + '"')
        self.commit()
        errors = self.errors()
        self.assertTrue(any("possible secret" in e for e in errors))
        self.assertFalse(any(sample in e for e in errors))

    def test_broken_local_readme_link(self):
        self.write("README.md", "[old](TEST_b159.md)")
        self.commit()
        self.assertTrue(any("unresolved relative link" in e for e in self.errors()))

    def test_cli_build_and_exit_codes(self):
        cmd = [sys.executable, guard.__file__, self.ref, "--repo", str(self.repo)]
        self.assertEqual(subprocess.run(cmd+["--expected-build","265"],capture_output=True).returncode, 0)
        self.assertEqual(subprocess.run(cmd+["--expected-build","268"],capture_output=True).returncode, 1)
        self.assertNotEqual(subprocess.run(cmd[:2]+["HEAD","--repo",str(self.repo),"--expected-build","265"],capture_output=True).returncode, 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
