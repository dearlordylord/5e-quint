// A string, or a comment that no string contains.
const STRING_OR_COMMENT_RE =
  /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\[\s\S])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

/** TypeScript text without its comments, so that a scan can't read a call that never runs. */
function stripTsComments(text) {
  return text.replace(STRING_OR_COMMENT_RE, (match) =>
    match.startsWith("/") ? match.replace(/[^\n]/g, " ") : match,
  );
}

module.exports = { stripTsComments };
