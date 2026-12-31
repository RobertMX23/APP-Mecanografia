"""
NewsPublisherPort adapters:
- LocalFileNewsPublisher: writes validated .json capsules to a local directory (Docker / catalog).
- CloudStorageRestNewsPublisher: uploads .json capsules to GCP Cloud Storage / Cloud CDN via REST v1.

@adr ADR-0003, ADR-0006
@contract contracts/schemas/capsule.schema.json
"""

from __future__ import annotations

import json
from pathlib import Path
import urllib.parse
import urllib.request


class LocalFileNewsPublisher:
    """Publishes curated news capsules as formatted JSON files in a local output folder."""

    def __init__(self, output_dir: str | Path) -> None:
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def publish_capsule(self, capsule: dict[str, object]) -> str:
        capsule_id = str(capsule["capsuleId"])
        out_path = self.output_dir / f"{capsule_id}.json"
        out_path.write_text(
            json.dumps(capsule, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return str(out_path)


class CloudStorageRestNewsPublisher:
    """Uploads curated news capsules to a GCP Cloud Storage bucket backing Cloud CDN."""

    def __init__(
        self,
        bucket_name: str,
        prefix: str = "catalog/noticias",
        timeout_sec: float = 5.0,
    ) -> None:
        self.bucket_name = bucket_name
        self.prefix = prefix.strip("/")
        self.timeout_sec = timeout_sec

    def _gcp_metadata_token(self) -> str:
        req = urllib.request.Request(
            "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
            headers={"Metadata-Flavor": "Google"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return str(data.get("access_token", ""))

    def publish_capsule(self, capsule: dict[str, object]) -> str:
        capsule_id = str(capsule["capsuleId"])
        object_name = f"{self.prefix}/{capsule_id}.json"
        encoded_name = urllib.parse.quote(object_name, safe="")
        url = (
            f"https://storage.googleapis.com/upload/storage/v1/b/{self.bucket_name}/o"
            f"?uploadType=media&name={encoded_name}"
        )
        body = json.dumps(capsule, ensure_ascii=False).encode("utf-8")
        token = self._gcp_metadata_token()
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "public, max-age=3600",
                "Authorization": f"Bearer {token}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
            resp.read()
        return f"gs://{self.bucket_name}/{object_name}"
