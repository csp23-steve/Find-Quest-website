import type { ItemReport } from '../types/findquest';

export interface CandidateMatch {
  lostReport: ItemReport;
  foundReport: ItemReport;
  score: number;
  matchReasons: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'lost', 'found',
  'item', 'around', 'some', 'very', 'color', 'black', 'white', 'blue', 'small', 'large',
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function scoreReportPair(lost: ItemReport, found: ItemReport): CandidateMatch | null {
  if (lost.type !== 'LOST' || found.type !== 'FOUND') return null;
  if (lost.status !== 'ACTIVE' || found.status !== 'ACTIVE') return null;
  if (lost.userId === found.userId) return null;

  let score = 0;
  const reasons: string[] = [];

  // 1. Category alignment (up to 35 pts)
  if (lost.category.trim().toLowerCase() === found.category.trim().toLowerCase()) {
    score += 35;
    reasons.push(`Same category (${lost.category})`);
  }

  // 2. Keyword overlap across title, description, identifyingCharacteristics (up to 35 pts)
  const lostTokens = tokenize(
    `${lost.title} ${lost.description} ${lost.identifyingCharacteristics}`,
  );
  const foundTokens = tokenize(
    `${found.title} ${found.description} ${found.identifyingCharacteristics}`,
  );

  const sharedKeywords: string[] = [];
  for (const token of lostTokens) {
    if (foundTokens.has(token)) {
      sharedKeywords.push(token);
    }
  }

  if (sharedKeywords.length > 0) {
    const unionSize = new Set([...lostTokens, ...foundTokens]).size || 1;
    const jaccard = sharedKeywords.length / unionSize;
    const keywordPts = Math.min(35, Math.round(sharedKeywords.length * 8 + jaccard * 25));
    score += keywordPts;
    reasons.push(`Matching details: ${sharedKeywords.slice(0, 4).join(', ')}`);
  }

  // 3. Location proximity (up to 20 pts)
  if (
    typeof lost.latitude === 'number' &&
    typeof lost.longitude === 'number' &&
    typeof found.latitude === 'number' &&
    typeof found.longitude === 'number'
  ) {
    const km = haversineDistanceKm(lost.latitude, lost.longitude, found.latitude, found.longitude);
    if (km <= 1) {
      score += 20;
      reasons.push(`Within ${Math.round(km * 1000)}m on map`);
    } else if (km <= 5) {
      score += 14;
      reasons.push(`Within ${km.toFixed(1)} km on map`);
    } else if (km <= 20) {
      score += 7;
      reasons.push(`Within ${Math.round(km)} km area`);
    }
  } else {
    const lostLoc = tokenize(lost.locationName);
    const foundLoc = tokenize(found.locationName);
    const sharedLoc = [...lostLoc].filter((w) => foundLoc.has(w));
    if (sharedLoc.length > 0) {
      score += 15;
      reasons.push(`Similar area (${sharedLoc.slice(0, 2).join(' ')})`);
    }
  }

  // 4. Temporal proximity (up to 10 pts)
  const daysDiff = Math.abs(lost.eventDateMillis - found.eventDateMillis) / (1000 * 60 * 60 * 24);
  if (daysDiff <= 2) {
    score += 10;
    reasons.push('Reported within 48h of each other');
  } else if (daysDiff <= 10) {
    score += 6;
    reasons.push('Reported within 10 days');
  }

  const clampedScore = Math.min(100, Math.max(0, Math.round(score)));
  if (clampedScore < 40 || reasons.length === 0) return null;

  return {
    lostReport: lost,
    foundReport: found,
    score: clampedScore,
    matchReasons: reasons.join(' · ').slice(0, 400),
  };
}

export function findMatchesForReports(
  reports: ItemReport[],
  focusUserId?: string,
): CandidateMatch[] {
  const lostList = reports.filter((r) => r.type === 'LOST' && r.status === 'ACTIVE');
  const foundList = reports.filter((r) => r.type === 'FOUND' && r.status === 'ACTIVE');
  const candidates: CandidateMatch[] = [];

  for (const lost of lostList) {
    for (const found of foundList) {
      if (focusUserId && lost.userId !== focusUserId && found.userId !== focusUserId) {
        continue;
      }
      const match = scoreReportPair(lost, found);
      if (match) {
        candidates.push(match);
      }
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}
