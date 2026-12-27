package workspace

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/nwverse/persona/server/internal/proto"
)

func TestOriginalImageValidatorBounds(t *testing.T) {
	home := t.TempDir()
	nodeDir := filepath.Join(home, ".persona")
	uploadsDay := filepath.Join(nodeDir, "uploads", "2026-12-27")
	healthReports := filepath.Join(home, ".persona", "health", "reports")
	altHealthReports := filepath.Join(home, ".persona", "health-m-1a2b", "reports")
	fakeHealthReports := filepath.Join(home, ".persona", "health-evil", "reports")
	outsideDir := filepath.Join(home, "Documents")
	sshDir := filepath.Join(home, ".ssh")
	for _, d := range []string{uploadsDay, healthReports, altHealthReports, fakeHealthReports, outsideDir, sshDir} {
		if err := os.MkdirAll(d, 0o700); err != nil {
			t.Fatal(err)
		}
	}

	validUpload := filepath.Join(uploadsDay, "Screenshot 1.png")
	validHealth := filepath.Join(healthReports, "lab.png")
	validAltHealth := filepath.Join(altHealthReports, "scan.png")
	invalidHealth := filepath.Join(fakeHealthReports, "nope.png")
	outsideFile := filepath.Join(outsideDir, "secret.png")
	sshKey := filepath.Join(sshDir, "id_rsa")
	for _, f := range []string{validUpload, validHealth, validAltHealth, invalidHealth, outsideFile, sshKey} {
		if err := os.WriteFile(f, []byte("png"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	escapeLink := filepath.Join(uploadsDay, "escape.png")
	if err := os.Symlink(outsideFile, escapeLink); err != nil {
		t.Fatal(err)
	}

	v := OriginalImageValidator{
		NodeDir:     nodeDir,
		Home:        home,
		ResolvePath: func(p, _ string) string { return p },
		RealPath:    filepath.EvalSymlinks,
	}

	images := []proto.Image{
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: validUpload},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: validHealth},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: validAltHealth},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: invalidHealth},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: outsideFile},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: sshKey},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: escapeLink},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: uploadsDay}, // directory, not regular file
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: filepath.Join(uploadsDay, "missing.png")},
		{Mime: "image/jpeg", Data: "AAAA", OriginalPath: validUpload + "\n/evil"},
	}

	got := v.ValidatedOriginalPaths(images)
	if len(got) != 3 {
		t.Fatalf("ValidatedOriginalPaths = %#v, want exactly 3 valid entries", got)
	}
	if got[0] != filepath.Clean(validUpload) {
		t.Fatalf("got[0] = %q, want %q", got[0], filepath.Clean(validUpload))
	}
	if got[1] != filepath.Clean(validHealth) {
		t.Fatalf("got[1] = %q, want %q", got[1], filepath.Clean(validHealth))
	}
	if got[2] != filepath.Clean(validAltHealth) {
		t.Fatalf("got[2] = %q, want %q", got[2], filepath.Clean(validAltHealth))
	}
}

func TestKeepImagePathsPreservesOriginalMetadataLines(t *testing.T) {
	home := t.TempDir()
	nodeDir := filepath.Join(home, ".persona")
	uploadsDay := filepath.Join(nodeDir, "uploads", "2026-12-27")
	if err := os.MkdirAll(uploadsDay, 0o700); err != nil {
		t.Fatal(err)
	}
	orig := filepath.Join(uploadsDay, "full.png")
	model := filepath.Join(uploadsDay, "model.jpg")
	for _, p := range []string{orig, model} {
		if err := os.WriteFile(p, []byte("img"), 0o600); err != nil {
			t.Fatal(err)
		}
	}

	v := OriginalImageValidator{
		NodeDir:     nodeDir,
		Home:        home,
		ResolvePath: func(p, _ string) string { return p },
		RealPath:    filepath.EvalSymlinks,
	}
	attached := v.AttachSavedImages("check this", []string{model}, []proto.Image{{Mime: "image/jpeg", Data: "AA", OriginalPath: orig}})
	kept := KeepImagePaths(attached, "path:")

	wantModelLine := model + "\npath:" + model + "\n"
	wantOrigLine := "original[0]:" + filepath.Clean(orig) + "\n"
	if !strings.Contains(kept, wantModelLine) {
		t.Fatalf("KeepImagePaths did not preserve model path line:\n%s", kept)
	}
	if !strings.Contains(kept, wantOrigLine) {
		t.Fatalf("KeepImagePaths did not preserve original metadata line:\n%s", kept)
	}
	if strings.Contains(kept, "path:original[0]:") {
		t.Fatalf("KeepImagePaths must not prefix original metadata line with path::\n%s", kept)
	}
}
