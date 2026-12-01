'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Stage beside each destination so renames also work for custom builds on other volumes.
function publish(outputs, cleanDirectories) {
    const changes = [];
    function stage(dest, directory) {
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        const temp = fs.mkdtempSync(path.join(path.dirname(dest), '.zui-build-'));
        const change = {dest, directory, temp, next: path.join(temp, 'next'), saved: path.join(temp, 'previous')};
        changes.push(change);
        if (directory) fs.mkdirSync(change.next);
        return change;
    }

    try {
        const directories = [];
        for (const dest of cleanDirectories) {
            if (fs.existsSync(dest) || [...outputs.keys()].some(file => file.startsWith(dest + path.sep))) {
                directories.push(stage(dest, true));
            }
        }
        for (const [file, contents] of outputs) {
            const parent = directories.find(dir => file.startsWith(dir.dest + path.sep));
            const dest = parent ? path.join(parent.next, path.relative(parent.dest, file)) : stage(file, false).next;
            fs.mkdirSync(path.dirname(dest), {recursive: true});
            fs.writeFileSync(dest, contents);
        }
        for (const change of changes) {
            if (fs.existsSync(change.dest)) {
                if (change.directory) fs.renameSync(change.dest, change.saved);
                else fs.copyFileSync(change.dest, change.saved, fs.constants.COPYFILE_FICLONE);
                change.hasBackup = true;
            }
            fs.renameSync(change.next, change.dest);
            change.installed = true;
        }
    } catch (error) {
        const failures = [error];
        for (const change of changes.slice().reverse()) {
            try {
                if (change.installed) fs.rmSync(change.dest, {recursive: change.directory, force: true});
                if (change.hasBackup) fs.renameSync(change.saved, change.dest);
            } catch (restoreError) {
                change.keepBackup = true;
                failures.push(new Error('Could not restore ' + change.dest + '; backup: ' + change.saved, {cause: restoreError}));
            }
        }
        if (failures.length > 1) throw new AggregateError(failures, failures.map(failure => failure.message).join('\n'));
        throw error;
    } finally {
        for (const change of changes) {
            if (!change.keepBackup) fs.rmSync(change.temp, {recursive: true, force: true});
        }
    }
}

module.exports = {publish};
