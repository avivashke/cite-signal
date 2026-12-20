# Plumbing niche scan table (20 leads)

Niche: Plumbers (home services). The 20 domains come from a public plumber business list. Each domain was scanned through the live CiteSignal API (POST /api/scan). The table shows the scan score (geoScore), the top 2 gaps (fixed gap order: live fetch failed, AI crawlers blocked, no JSON-LD schema, no meta description, no h1, no OpenGraph tags, low content), the public contact route (mailto or contact link found on the public site), and the priority (High >= 70, Medium >= 40, Low < 40).

| Business | Domain | Score | Top 2 gaps | Public contact route | Priority |
| --- | --- | --- | --- | --- | --- |
| Mendel Plumbing, Heating & Electric | callmendel.com | 80 | none | /contact | High |
| Korrect Plumbing, Heating & Air Conditioning, Inc. | korrectplumbing.com | 80 | none | mailto:nxbusiness@gmail.com | High |
| Roto-Rooter of Charleston | charlestonrotorooter.com | 80 | none | mailto:csr@charlestonrotorooter.com | High |
| Bannister Plumbing & Air | bannisterplumbing.com | 80 | none | /contact | High |
| The Plumber | theplumberav.com | 80 | none | mailto:iamtheplumber1@yahoo.com | High |
| Midway Plumbing | midwayplumbing.com | 80 | none | /contact | High |
| M&M Plumbing Heating and Cooling Inc. | mm-plumbing.com | 80 | none | /contact-us | High |
| Omaha Drain | omaha-drain.com | 80 | none | /contact-us | High |
| The Aussie Plumber | theaussieplumbing.com | 80 | none | /contact-us | High |
| John Padilla Plumbing, Sewer and Drains | jpplumbers.com | 80 | none | /contact-us | High |
| Mother Modern Plumbing, Sewer & Drain | callmother.com | 80 | none | https://callmother.com/contact | High |
| C. V. Wenger Inc. | cvwenger.com | 80 | none | none found | High |
| Courtesy Plumbing | plungeit.com | 78 | low content (wordCount 551) | mailto:mickey@courtesyplumbingil.com | High |
| Kinsey Plumbing, Heating and Air | kinseyservices.com | 77 | no h1 | /contact | High |
| Prospector Plumbing and Heating | prospectorplumbing.com | 77 | no OpenGraph tags | mailto:info@prospectorplumbing.com | High |
| Dignity Plumbing | dignityplumbing.com | 55 | no JSON-LD schema; no meta description | /contact-us | Medium |
| Wilson Plumbing, Heating, Cooling and Electric | wilsonplumbingandheating.com | 62 | no JSON-LD schema; no OpenGraph tags | mailto:kwallace@bettercallwilson.com | Medium |
| SLAM Plumbing | slammechanical.com | 62 | no JSON-LD schema; low content (wordCount 521) | /contact | Medium |
| Godwin Plumbing & Hardware | godwinplumbing.com | 62 | no JSON-LD schema; no OpenGraph tags | /contact | Medium |
| Hot Water Guys | hotwaterguys.com | 65 | no JSON-LD schema | mailto:service@hotwaterguys.com | Medium |

## Top 5 lowest-scored leads (re-ranked by score + reachable contact route)

Re-ranked 2026-12-20. Order: score ascending, then mailto before page contact.

| Rank | Business | Domain | Score | Top 2 gaps | Public contact route (verified type) | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Dignity Plumbing | dignityplumbing.com | 55 | no JSON-LD schema; no meta description | /contact-us (page) | Medium |
| 2 | Wilson Plumbing, Heating, Cooling and Electric | wilsonplumbingandheating.com | 62 | no JSON-LD schema; no OpenGraph tags | mailto:kwallace@bettercallwilson.com (mailto) | Medium |
| 3 | SLAM Plumbing | slammechanical.com | 62 | no JSON-LD schema; low content (wordCount 521) | /contact (page) | Medium |
| 4 | Godwin Plumbing & Hardware | godwinplumbing.com | 62 | no JSON-LD schema; no OpenGraph tags | /contact (page) | Medium |
| 5 | Hot Water Guys | hotwaterguys.com | 65 | no JSON-LD schema | mailto:service@hotwaterguys.com (mailto) | Medium |

## Ranks 6–10 verification (live re-check 2026-12-20)

Verified live via POST /api/scan. Order: score ascending, then mailto before page contact. All contact routes confirmed reachable. No dead/duplicate/uncontactable leads; replacement candidates available from ranks 11–20 if needed.

| Rank | Business | Domain | Score | Top 2 gaps (live) | Public contact route (verified type) | Priority | Personalisation fact | Confidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 6 | Prospector Plumbing and Heating | prospectorplumbing.com | 77 | no OpenGraph tags; moderate content | mailto:info@prospectorplumbing.com (mailto) | Medium | Based in Alaska; h1 reads "Expert plumbing & heating, done right the first time" | High (direct email on public site) |
| 7 | Kinsey Plumbing, Heating and Air | kinseyservices.com | 77 | no h1; has OpenGraph tags | /contact (page) | Medium | Scanned as Kinsey Plumbing in Austin, TX serving local heating/cooling market | High (page link on site) |
| 8 | Courtesy Plumbing | plungeit.com | 78 | low content (wordCount 551) | mailto:mickey@courtesyplumbingil.com (mailto) | High | Based in Bolingbrook, IL; title reads "Plumber in Bolingbrook, IL" | High (direct email on public site) |
| 9 | Korrect Plumbing, Heating & Air Conditioning, Inc. | korrectplumbing.com | 80 | none (full schema + OG) | mailto:nxbusiness@gmail.com (mailto) | High | Family-owned since 1950; h1 reads "Dayton's Plumbing & HVAC Experts Since 1950" | High (direct email on public site) |
| 10 | Roto-Rooter of Charleston | charlestonrotorooter.com | 80 | none (full schema + OG) | mailto:csr@charlestonrotorooter.com (mailto) | High | Based in Charleston, SC; title reads "Professional Plumber in Charleston, SC" | High (direct email on public site) |

Replacement candidate rule: if any of ranks 6–10 is later found dead/duplicate/uncontactable, the next candidates from the remaining 80-scored leads are, in order: The Plumber (theplumberav.com, mailto:iamtheplumber1@yahoo.com), Bannister Plumbing & Air (bannisterplumbing.com, /contact), Midway Plumbing (midwayplumbing.com, /contact), M&M Plumbing (mm-plumbing.com, /contact-us), Omaha Drain (omaha-drain.com, /contact-us), The Aussie Plumber (theaussieplumbing.com, /contact-us), John Padilla Plumbing (jpplumbers.com, /contact-us), Mother Modern Plumbing (callmother.com, https://callmother.com/contact). C. V. Wenger (cvwenger.com) is excluded as its public contact route is "none found".
