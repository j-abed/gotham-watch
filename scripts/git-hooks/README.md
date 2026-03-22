# Git hooks

This repo includes a **`prepare-commit-msg`** hook that removes automated lines such as `Made-with: Cursor` from commit messages, so commits stay free of tooling trailers.

Enable once per clone (from the repository root):

```bash
chmod +x scripts/git-hooks/prepare-commit-msg
git config core.hooksPath scripts/git-hooks
```

To disable later:

```bash
git config --unset core.hooksPath
```

Also turn off any IDE option that appends `--trailer "Made-with: Cursor"` (or other trailers) when committing.
