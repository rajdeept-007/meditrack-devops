import logging
import httpx
from typing import Optional, Dict, Any
from ..config import settings

logger = logging.getLogger(__name__)


def _first_item(value: Any) -> Optional[Any]:
    """Safely return the first element of a non-empty list, else None."""
    if isinstance(value, list) and len(value) > 0:
        return value[0]
    return None


async def fetch_openfda_drug_info(drug_name: str) -> Optional[Dict[str, Any]]:
    """
    Query OpenFDA drug label API for drug metadata.
    Enforces strict timeouts and gracefully handles HTTP errors, rate limits,
    or malformed responses without crashing calling endpoints.
    """
    if not drug_name or not drug_name.strip():
        return None

    clean_name = drug_name.strip().replace('"', "")
    base_url = settings.OPENFDA_API_URL or "https://api.fda.gov/drug/label.json"
    url = f"{base_url}?search=openfda.brand_name:\"{clean_name}\"+openfda.generic_name:\"{clean_name}\"&limit=1"

    try:
        # Enforce 3.5s timeout for fast response resilience
        async with httpx.AsyncClient(timeout=3.5) as client:
            resp = await client.get(url)

            if resp.status_code == 200:
                data = resp.json()
                results = data.get("results", [])
                if isinstance(results, list) and len(results) > 0:
                    first = results[0] or {}
                    openfda = first.get("openfda") or {}

                    generic = _first_item(openfda.get("generic_name"))
                    brand = _first_item(openfda.get("brand_name")) or drug_name
                    manufacturer = _first_item(openfda.get("manufacturer_name"))
                    substance = _first_item(openfda.get("substance_name"))
                    route = _first_item(openfda.get("route"))
                    dosage_form = _first_item(openfda.get("dosage_form"))

                    raw_desc = (
                        _first_item(first.get("indications_and_usage"))
                        or _first_item(first.get("description"))
                        or ""
                    )
                    description = raw_desc[:500] if isinstance(raw_desc, str) else ""

                    raw_storage = _first_item(first.get("storage_and_handling"))
                    storage = (
                        raw_storage[:200]
                        if isinstance(raw_storage, str) and raw_storage
                        else "Store at room temperature 20°C to 25°C (68°F to 77°F)"
                    )

                    return {
                        "name": brand or drug_name,
                        "generic_name": generic or substance or drug_name,
                        "active_ingredient": substance or generic,
                        "manufacturer": manufacturer,
                        "route": route,
                        "dosage_form": dosage_form,
                        "description": description,
                        "storage_req": storage
                    }
            elif resp.status_code == 404:
                # Normal when drug label not indexed in OpenFDA
                return None
            elif resp.status_code == 429:
                logger.warning(f"OpenFDA rate limit encountered for query: {drug_name}")
                return None
            else:
                logger.warning(f"OpenFDA returned unexpected HTTP status {resp.status_code} for query: {drug_name}")
                return None

    except httpx.TimeoutException:
        logger.warning(f"OpenFDA API timed out for drug: {drug_name}")
        return None
    except httpx.RequestError as exc:
        logger.warning(f"OpenFDA API request error for drug {drug_name}: {exc}")
        return None
    except Exception as exc:
        logger.warning(f"Unexpected error querying OpenFDA for drug {drug_name}: {exc}")
        return None

    return None
