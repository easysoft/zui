'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Stage beside each destination so renames also work for custom builds on other volumes.
function publish(outputs, cleanDirectories) {
    const changes = [];
    function stage(dest, cleanEntry) {
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        const temp = fs.mkdtempSync(path.join(path.dirname(dest), '.zui-build-'));
        const change = {dest, cleanEntry, temp, next: path.join(temp, 'next'), saved: path.join(temp, 'previous')};
        changes.push(change);
        return change;
    }

    try {
        // Gulp cleans "<root>/**/*". Keep the root itself (possibly a deployment
        // symlink) and its direct dot entries; replace each visible child as a unit.
        const entries = new Map();
        for (const directory of cleanDirectories) {
            if (!fs.existsSync(directory)) continue;
            for (const name of fs.readdirSync(directory)) {
                if (name.startsWith('.')) continue;
                const dest = path.join(directory, name);
                entries.set(dest, stage(dest, true));
            }
        }
        for (const [file, contents] of outputs) {
            let dest;
            for (const directory of cleanDirectories) {
                if (!file.startsWith(directory + path.sep)) continue;
                const [name, ...rest] = path.relative(directory, file).split(path.sep);
                if (name.startsWith('.')) break;
                const entry = path.join(directory, name);
                if (!entries.has(entry)) entries.set(entry, stage(entry, true));
                dest = path.join(entries.get(entry).next, ...rest);
                break;
            }
            if (!dest) {
                // Gulp writes through any existing file symlink in a standalone build.
                const link = fs.lstatSync(file, {throwIfNoEntry: false})?.isSymbolicLink();
                dest = stage(link ? fs.realpathSync(file) : file, false).next;
            }
            fs.mkdirSync(path.dirname(dest), {recursive: true});
            fs.writeFileSync(dest, contents);
        }
        for (const change of changes) {
            if (fs.lstatSync(change.dest, {throwIfNoEntry: false})) {
                if (change.cleanEntry) fs.renameSync(change.dest, change.saved);
                else fs.copyFileSync(change.dest, change.saved, fs.constants.COPYFILE_FICLONE);
                change.hasBackup = true;
            }
            if (fs.existsSync(change.next)) {
                fs.renameSync(change.next, change.dest);
                change.installed = true;
            }
        }
    } catch (error) {
        const failures = [error];
        for (const change of changes.slice().reverse()) {
            try {
                if (change.installed) fs.rmSync(change.dest, {recursive: change.cleanEntry, force: true});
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
