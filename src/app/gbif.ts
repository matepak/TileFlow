export interface GbifMatch {
    matchType: string;
    canonicalName?: string;
    scientificName?: string;
    status?: string;
    kingdom?: string;
}

/** Sends only the name, and only when the author asks. */
export const matchName = async (name: string): Promise<GbifMatch> => {
    const response = await fetch(
        `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(name)}`,
        { signal: AbortSignal.timeout(10_000) }
    );
    if (!response.ok) throw new Error(`GBIF answered ${response.status}`);
    return response.json();
};
