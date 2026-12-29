snapshot() {
  git rev-parse HEAD "HEAD^{tree}" || return
  git status --untracked-files=all || return
  git diff --name-only -z c70a08a63a41e41703543b36ec54a135298bde5e HEAD |
    xargs -0 sha256sum || return
  head=$(git rev-parse HEAD) || return
  tree=$(git rev-parse "HEAD^{tree}") || return
  status=$(git status --porcelain --untracked-files=all) || return
  test "$head" = "$expected_head" &&
    test "$tree" = "$expected_tree" &&
    test -z "$status"
}
