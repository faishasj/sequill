import type { ModuleOptions } from 'webpack';

const LAZY_IMPORTS = /[/\\]loadElk\.ts$/;

export const tsRules: Required<ModuleOptions>["rules"] = [
  {
    test: /\.tsx?$/,
    exclude: [/(node_modules|\.webpack)/, LAZY_IMPORTS],
    use: { loader: "ts-loader", options: { transpileOnly: true } },
  },
  {
    // tsconfig's commonjs turns import() into require(), which webpack can't split into its own file.
    test: LAZY_IMPORTS,
    use: {
      loader: "ts-loader",
      options: { transpileOnly: true, instance: "lazy-imports", compilerOptions: { module: "es2020" } },
    },
  },
];

export const rules: Required<ModuleOptions>['rules'] = [
  {
    // We're specifying native_modules in the test because the asset relocator loader generates a
    // "fake" .node file which is really a cjs file.
    test: /native_modules[/\\].+\.node$/,
    use: 'node-loader',
  },
  {
    test: /[/\\]node_modules[/\\].+\.(m?js|node)$/,
    // The loader leaves a bare require() in elkjs, which the renderer doesn't have.
    exclude: /[/\\]node_modules[/\\]elkjs[/\\]/,
    parser: { amd: false },
    use: {
      loader: '@vercel/webpack-asset-relocator-loader',
      options: {
        outputAssetBase: 'native_modules',
      },
    },
  },
  ...tsRules,
];
