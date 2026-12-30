const oxlintHostedPlugins = new Set([
  "eslint-plugin-simple-import-sort",
  "eslint-plugin-sort-destructure-keys",
]);

module.exports = {
  hooks: {
    readPackage(pkg) {
      // These rules execute through Oxlint's JavaScript plugin API.
      if (oxlintHostedPlugins.has(pkg.name)) {
        delete pkg.peerDependencies?.eslint;
        delete pkg.peerDependenciesMeta?.eslint;
      }
      return pkg;
    },
  },
};
