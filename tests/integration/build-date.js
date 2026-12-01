module.exports = function withoutBuildDate(contents) {
    // latin1 preserves arbitrary file bytes while comparing the ASCII headers.
    var banners = /^(?:\/\*!\n \* ZUI:[^\n]*\n \* [^\n]*\n \* GitHub:[^\n]*\n \* Copyright \(c\) \d{4} [^\n]*; Licensed [^\n]*\n \*\/\s*)+/;
    return contents.toString('latin1').replace(banners, function (header) {
        return header.replace(/ - \d{4}-\d{2}-\d{2}(?=\n)/g, ' - 2000-01-01')
            .replace(/\n \* Copyright \(c\) \d{4}/g, '\n * Copyright (c) 2000');
    });
};
