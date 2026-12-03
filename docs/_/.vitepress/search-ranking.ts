interface SearchSection {
    id: string;
    title: string;
    titles: string[];
}

/** Move a whole-query match ahead of incidental mentions, preserving the other section scores. */
export function prioritizeExactPage<T extends SearchSection>(results: T[], query: string): T[] {
    const name = query.trim().toLowerCase();
    const position = results.findIndex(({id, title, titles}) => {
        if (titles.length) return false;
        if (title.toLowerCase() === name) return true;
        const slug = id.match(/\/lib\/[^/]+\/(?:@[^/]+\/)?([^/]+)\/#/)?.[1];
        return slug === name || slug?.replace(/-/g, '') === name;
    });
    if (position > 0) results.unshift(...results.splice(position, 1));
    return results;
}
