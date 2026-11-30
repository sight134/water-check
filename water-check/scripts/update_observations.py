"""서울시 일반측정망의 검증된 월별 관측값을 정적 스냅샷으로 저장한다.

사용법: python scripts/update_observations.py
출처: https://swo.seoul.go.kr/water/waterMesntkSttus.do
기간: 2025-10 ~ 2026-09 (각 지점 매월 1회)

공개 화면이 사용하는 조회 요청을 호출합니다. 응답에 결측이나 중복 월이 있으면
기존 JSON을 덮어쓰지 않고 실패합니다.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener


BASE = "https://swo.seoul.go.kr"
SOURCE_URL = f"{BASE}/water/waterMesntkSttus.do"
SEARCH_URL = f"{BASE}/water/waterMesntkSttusSearch.do"
OUTPUT = Path(__file__).resolve().parents[1] / "dist" / "observations.json"
SITES = [
    ("hangang", "한강", "노량진", "한강본류"),
    ("hangang", "한강", "잠실", "한강본류"),
    ("jungnang", "중랑천", "중랑천4", "지천"),
    ("jungnang", "중랑천", "중랑천5", "지천"),
    ("cheonggye", "청계천", "청계천2", "지천"),
    ("cheonggye", "청계천", "청계천3", "지천"),
]


def fetch_json(opener, station: str, page: int) -> dict:
    body = urlencode(
        {
            "w_gubun": "",
            "schFrDate": "2025-10",
            "schEnDate": "2026-10",  # 종료월을 포함하기 위한 다음 달 경계
            "searchKeyword": "",
            "currentPage": str(page),
            "w_auto_nm": station,
        }
    ).encode("utf-8")
    request = Request(
        SEARCH_URL,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "Referer": SOURCE_URL},
    )
    with opener.open(request, timeout=30) as response:
        return json.load(response)


def main() -> None:
    opener = build_opener(HTTPCookieProcessor(CookieJar()))
    with opener.open(SOURCE_URL, timeout=30):
        pass
    stations = []
    for river_id, river, station, category in SITES:
        raw_rows = []
        for page in range(1, 5):
            rows = fetch_json(opener, station, page).get("resultList") or []
            if not rows:
                break
            raw_rows.extend(rows)
            if len(rows) < 10:
                break
        observations = []
        for row in raw_rows:
            date_raw = str(row.get("MSR_DATE", ""))[:8]
            if row.get("SITE_ID") != station or not ("20251001" <= date_raw <= "20260930"):
                continue
            if any(row.get(field) is None for field in ("W_BOD", "U_TOC", "W_DO")):
                raise ValueError(f"{station} {date_raw}: BOD/TOC/DO 결측")
            observations.append(
                {
                    "date": f"{date_raw[:4]}-{date_raw[4:6]}-{date_raw[6:8]}",
                    "bod": float(row["W_BOD"]),
                    "toc": float(row["U_TOC"]),
                    "do": float(row["W_DO"]),
                }
            )
        observations.sort(key=lambda item: item["date"])
        months = [item["date"][:7] for item in observations]
        expected = [f"{year}-{month:02d}" for year, months_range in ((2025, range(10, 13)), (2026, range(1, 10))) for month in months_range]
        if months != expected:
            raise ValueError(f"{station}: 12개월 자료 불완전 또는 중복: {months}")
        stations.append(
            {
                "id": station,
                "riverId": river_id,
                "river": river,
                "station": station,
                "category": category,
                "observations": observations,
            }
        )
        print(f"{river} {station}: {len(observations)}개월, {observations[0]['date']} ~ {observations[-1]['date']}")

    payload = {
        "sourceName": "서울특별시 물순환정보 공개시스템 일반측정망",
        "sourceUrl": SOURCE_URL,
        "provider": "서울특별시",
        "retrievedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "periodStart": "2025-10",
        "periodEnd": "2026-09",
        "unit": "mg/L",
        "stations": stations,
    }
    temporary = OUTPUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(OUTPUT)
    print(f"저장 완료: {OUTPUT} ({sum(len(site['observations']) for site in stations)}건)")


if __name__ == "__main__":
    main()
