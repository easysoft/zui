const path = require('path');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const glob = require('glob');

const entry = {};
const htmlPages = [];

function addPage(name, script, filename) {
  entry[name] = script;
  htmlPages.push(new HtmlWebpackPlugin({
    filename,
    template: path.join(path.dirname(script), name + '.html'),
    chunks: [name],
    minify: {
      collapseWhitespace: false,
      removeComments: false,
      removeRedundantAttributes: false,
      removeScriptTypeAttributes: false,
      removeStyleLinkTypeAttributes: false,
      useShortDoctype: false
    }
  }));
}

glob.sync('./src/page/*/index.js').forEach(script => {
  const name = path.basename(path.dirname(script));
  addPage(name, script, `./${name}/${name}.html`);
});
addPage('index', './src/index/index.js', 'index.html');

module.exports = {
  entry,
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name]/index.js',
  },
  devtool: 'inline-source-map',
  devServer: {
    contentBase: './dist'
  },
  plugins: [
    new CleanWebpackPlugin(),
    ...htmlPages,
    new MiniCssExtractPlugin({
      filename: './[name]/css/index.css',
    }),
  ],
  module: {
    rules: [{
      test: /\.js$/,
      exclude: /node_modules/,
      use: [{
        loader: 'babel-loader',
        options: {
          presets: [
            ['@babel/preset-env', {
              useBuiltIns: 'usage',
              corejs: '3'
            }]
          ],
          plugins: ['@babel/transform-runtime']
        }
      }],
    }, {
      test: /\.css$/,
      use: [
        MiniCssExtractPlugin.loader,
        'css-loader',
        'postcss-loader'
      ]
    }, {
      test: /\.less$/,
      use: [
        MiniCssExtractPlugin.loader,
        'css-loader',
        'postcss-loader',
        'less-loader'
      ]
    }]
  },
  externals: {
    jquery: 'jQuery'
  }
}
