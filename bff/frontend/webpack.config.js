"use strict";

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");

const IS_PROD = process.env.NODE_ENV === "production";

const paths = {
    root: path.resolve(process.cwd()),
    pages: path.resolve(process.cwd(), "frontend", "pages"),
    public: path.resolve(process.cwd(), "public")
};

//=====================
// Every folder under frontend/pages is a page, and each page is built into
// one script and one style of its own: a page loads what it uses and
// nothing of the others.
//======================
const entry = {};
fs.readdirSync(paths.pages, { withFileTypes: true }).filter(function isFolder(dirent) {
    return dirent.isDirectory();
}).forEach(function addPage(dirent) {
    entry[dirent.name] = [path.resolve(paths.pages, dirent.name, "index.js")];
});

//=====================
// The name of a built file holds a mark of its content, so that a browser
// can keep a file for good and still gets the new one after a change.
// manifest.json says which name each page's script and style have now; the
// server reads it to write the page (backend/src/jobs/readPageAssets.js).
// It is written at the last stage, when the names are final.
//======================
const manifestPlugin = {
    apply: function apply(compiler) {
        compiler.hooks.thisCompilation.tap("Manifest", function onCompilation(compilation) {
            compilation.hooks.processAssets.tap({
                name: "Manifest",
                stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT
            }, function writeManifest() {
                const manifest = {};
                compilation.entrypoints.forEach(function addEntry(entrypoint, name) {
                    entrypoint.getFiles().forEach(function addFile(file) {
                        const kind = path.extname(file);
                        if (kind === ".js" || kind === ".css") {
                            manifest[name + kind] = file;
                        }
                    });
                });
                compilation.emitAsset("manifest.json", new compiler.webpack.sources.RawSource(JSON.stringify(manifest, null, 2) + "\n"));
            });
        });
    }
};

module.exports = {
    mode: IS_PROD ? "production" : "development",
    // A source map in a file of its own while developing; none in a build to
    // run, which stays small.
    devtool: IS_PROD ? false : "source-map",
    entry: entry,
    output: {
        path: paths.public,
        filename: "[name]_[contenthash].js",
        clean: true
    },
    resolve: {
        // require("frontend/...") is read from the folder of the BFF.
        modules: [paths.root, "node_modules"]
    },
    module: {
        rules: [
            {
                test: /\.css$/,
                use: [MiniCssExtractPlugin.loader, "css-loader"]
            }
        ]
    },
    plugins: [
        new MiniCssExtractPlugin({ filename: "[name]_[contenthash].css" }),
        manifestPlugin
    ],
    performance: { hints: false },
    stats: "errors-warnings"
};
