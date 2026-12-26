"""Regional streaming availability service powered by TMDB Watch Providers."""

from __future__ import annotations

from typing import Any

from app.schemas.movie import MovieAvailabilityResponse, WatchProviderItem
from app.services.tmdb import tmdb_get

_BUCKET_TYPES = ("flatrate", "free", "ads", "rent", "buy")


def parse_watch_providers(
    movie_id: int,
    region: str,
    raw_payload: dict[str, Any],
) -> MovieAvailabilityResponse:
    """Extract only official TMDB-reported provider entries for the requested region."""
    region_code = region.strip().upper()
    results = raw_payload.get("results") or {}
    region_data = results.get(region_code)

    if not isinstance(region_data, dict):
        return MovieAvailabilityResponse(movie_id=movie_id, region=region_code)

    official_link = region_data.get("link")
    if official_link and not (
        str(official_link).startswith("https://") or str(official_link).startswith("http://")
    ):
        official_link = None

    buckets: dict[str, list[WatchProviderItem]] = {bucket: [] for bucket in _BUCKET_TYPES}
    combined: list[WatchProviderItem] = []

    for bucket in _BUCKET_TYPES:
        entries = region_data.get(bucket) or []
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            provider_id = entry.get("provider_id")
            provider_name = entry.get("provider_name")
            if provider_id is None or not provider_name:
                continue
            item = WatchProviderItem(
                provider_id=int(provider_id),
                provider_name=str(provider_name),
                logo_path=entry.get("logo_path"),
                type=bucket,
                link=official_link,
            )
            buckets[bucket].append(item)
            combined.append(item)

    return MovieAvailabilityResponse(
        movie_id=movie_id,
        region=region_code,
        link=official_link,
        flatrate=buckets["flatrate"],
        free=buckets["free"],
        ads=buckets["ads"],
        rent=buckets["rent"],
        buy=buckets["buy"],
        providers=combined,
    )


async def fetch_movie_availability(movie_id: int, region: str) -> MovieAvailabilityResponse:
    """Fetch official streaming availability for a movie in a specific ISO region."""
    region_code = region.strip().upper()
    raw = await tmdb_get(f"/movie/{movie_id}/watch/providers", cache_ttl=600.0)
    return parse_watch_providers(movie_id, region_code, raw)
