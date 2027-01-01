"use strict";

const fs = require("node:fs");
const path = require("node:path");
const process = require("node:process");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");

const { PATHS } = require(path.resolve(process.cwd(), "backend", "constants"));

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

//=====================
// A file that is copied into the build (the rules on "asset/resource"
// below) is copied as it is. Left alone, the build would shorten those of
// them that are scripts, as it shortens the pages' own: the face tracker's
// loader would then no longer be the file its maker published. Each is
// marked as already short before that stage, which then passes it by.
//======================
const copiedAsTheyArePlugin = {
    apply: function apply(compiler) {
        compiler.hooks.thisCompilation.tap("CopiedAsTheyAre", function onCompilation(compilation) {
            compilation.hooks.processAssets.tap({
                name: "CopiedAsTheyAre",
                stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONS
            }, function markCopies() {
                compilation.getAssets().forEach(function mark(asset) {
                    if (typeof asset.info.sourceFilename === "string") {
                        compilation.updateAsset(asset.name, asset.source, { minimized: true });
                    }
                });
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
        // A file a page loads by its address while it runs (below) is asked
        // for where the server gives the build, and is named as the
        // scripts are.
        publicPath: PATHS.PUBLIC,
        assetModuleFilename: "[name]_[contenthash][ext]",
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
            },
            //=====================
            // What a page loads by address while it runs, and not as part
            // of its script: the face tracker's program (its loader and
            // its WebAssembly), the tracker's model, and the program of
            // the audio thread. Each is copied into the build as it is,
            // and require() gives its address. Nothing of them is fetched
            // from another computer.
            //======================
            {
                test: /\.(wasm|task)$/,
                type: "asset/resource"
            },
            {
                test: /(vision_wasm_internal|\.worklet)\.js$/,
                type: "asset/resource"
            }
        ]
    },
    plugins: [
        new MiniCssExtractPlugin({ filename: "[name]_[contenthash].css" }),
        copiedAsTheyArePlugin,
        manifestPlugin
    ],
    //=====================
    // The face tracker's package can also load its program as a module,
    // by a name it works out while it runs, and webpack warns that it
    // cannot know that name. The pages hand the tracker the addresses of
    // the build (pages/speech-recording/assets.js) and that way is not
    // taken.
    //======================
    ignoreWarnings: [{ module: /@mediapipe[\\/]tasks-vision/, message: /the request of a dependency is an expression/ }],
    performance: { hints: false },
    stats: "errors-warnings"
};
