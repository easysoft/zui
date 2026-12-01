var fs = require('fs');
var path = require('path');
var execFileSync = require('child_process').execFileSync;

fs.readdirSync(__dirname).filter(function (name) {
    return name !== 'run.js' && name.endsWith('.js');
}).sort().forEach(function (name) {
    execFileSync(process.execPath, [path.join(__dirname, name)], {stdio: 'inherit'});
    console.log('Passed ' + name);
});
