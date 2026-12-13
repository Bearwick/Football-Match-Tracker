# Matchbook

A personal matchday journal for football matches you've attended. Search Premier League, Champions League, Carabao Cup and FA Cup fixtures by season, add matches to your collection, and select a match to see its details.

## Run and publish

This is a static site with no build step or private API key. Serve the repository locally (for example, run `python3 -m http.server` and visit `http://localhost:8000`) or publish the repository root using [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). In the repository's Pages settings, choose **Deploy from a branch**, select the branch containing the site and `/ (root)`, then save.

Match data comes from ESPN's public scoreboard API. Its availability, rate limits and coverage of competitions, seasons and match details are controlled by the provider; some searches may return no data. An internet connection is required to search. Your saved matches are stored in your browser's local storage, not in GitHub or an account: they remain on that browser and device until its site data is cleared.

Choose a competition and season, then start typing a team to load and filter its fixtures. Leave the team field empty and select **Find matches** to browse the season. Select **Find matches** again to retry if the provider cannot be reached.
