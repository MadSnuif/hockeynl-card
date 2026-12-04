const CARD_VERSION = "2.1.0";
const DEFAULT_TITLE = "Hockey wedstrijden";
const TRACKER_PLATFORM = "hockey_team_tracker";

const STYLES = `
  .team-container {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border: 1px solid var(--divider-color, #6e6e6e);
    border-radius: var(--ha-card-border-radius, 12px);
    padding: 4px 2px;
    margin: 4px;
  }
  .team {
    text-align: center;
    width: 100%;
  }
  .team-logo {
    height: 50px;
    margin-bottom: 5px;
  }
  .team-name {
    font-size: 14px;
  }
  .match-data {
    width: 100%;
  }
  .match-city {
    margin: 0 10px;
    text-align: center;
  }
  .match-field {
    font-weight: bold;
    margin: 0 10px;
    text-align: center;
  }
  .match-address {
    margin: 0 10px;
    text-align: center;
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .match-date,
  .match-time {
    text-align: center;
  }
  .hint {
    color: var(--secondary-text-color);
    text-align: center;
    padding: 8px;
  }
`;

// Voorkomt dat tekst uit sensoren als HTML wordt uitgevoerd.
const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const pad = (n) => String(n).padStart(2, "0");

// "HC Gouda Heren 1" -> { club: "HC Gouda Heren", team: "1" }
const splitTeam = (name = "") => {
  const parts = name.split(" ");
  const team = parts.pop();
  return { club: parts.join(" "), team };
};

// "Straat 12\n1234 AB Plaats" -> "Plaats"
const cityFromAddress = (address = "") => {
  const line2 = address.split("\n")[1];
  if (!line2) return "";
  const parts = line2.trim().split(" ");
  parts.shift(); // postcode cijfers
  if (parts.length && /^[A-Z]{2}$/.test(parts[0])) parts.shift(); // postcode letters
  return parts.join(" ");
};

// "Calslaan 101\n2804RT Gouda" -> "Calslaan 101"
const streetFromAddress = (address = "") => address.split("\n")[0].trim();

// "Mammoet (Gouda), Sportcentrum De" -> "Sportcentrum De Mammoet"
const prettyFacility = (name = "") => {
  const m = name.match(/^(.*?)\s*\((.*?)\),\s*(.+)$/);
  return m ? `${m[3]} ${m[1]}` : name;
};

// Zaalhockey herkennen aan de competitie of het hockeytype
const isIndoor = (a) =>
  a.competition_period === "Zaal" ||
  a.home?.hockey_type === "ZA" ||
  /-ZA-/.test(a.competition_sport_type ?? "");

class HockeyNLCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._lastStates = null;
  }

  // ---------- Visuele editor (zorgt voor tabbladen Zichtbaarheid/Indeling) ----------

  static getConfigForm() {
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        { name: "hide_title", selector: { boolean: {} } },
        {
          name: "entities",
          required: true,
          selector: { entity: { multiple: true, filter: { domain: "sensor" } } },
        },
      ],
      computeLabel: (schema) =>
        ({
          title: "Titel",
          hide_title: "Titel verbergen",
          entities: "Teams (sensoren)",
        })[schema.name],
      computeHelper: (schema) =>
        ({
          title: `Leeg laten voor "${DEFAULT_TITLE}"`,
          entities: "Sensoren van de Hockey Team Tracker integratie",
        })[schema.name],
    };
  }

  static getStubConfig(hass) {
    const entities = Object.keys(hass.states)
      .filter((id) => hass.entities?.[id]?.platform === TRACKER_PLATFORM)
      .slice(0, 2);
    return { entities };
  }

  // ---------- Configuratie ----------

  setConfig(config) {
    if (config.entities !== undefined && !Array.isArray(config.entities)) {
      throw new Error("'entities' moet een lijst met sensoren zijn");
    }
    this._config = { ...config, entities: config.entities ?? [] };
    this._lastStates = null; // forceer opnieuw tekenen
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    // Alleen opnieuw tekenen als een van onze sensoren veranderd is,
    // anders knippert de kaart (en laden de logo's) bij elke state-wijziging in HA.
    const states = this._config.entities.map((id) => hass.states[id]);
    const changed =
      !this._lastStates ||
      states.length !== this._lastStates.length ||
      states.some((s, i) => s !== this._lastStates[i]);
    if (!changed) return;
    this._lastStates = states;
    this._render();
  }

  // Hoogte in het masonry-dashboard (1 eenheid = 50px)
  getCardSize() {
    return 1 + this._config.entities.length * 2;
  }

  // Grootte in het sections-dashboard (12 kolommen breed grid)
  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  // ---------- Weergave ----------

  _render() {
    if (!this._config || !this._hass) return;

    const { title, hide_title, entities } = this._config;
    // title: '' blijft werken zoals in 1.02 (titel weg)
    const header = hide_title || title === "" ? "" : title ?? DEFAULT_TITLE;

    const body = entities.length
      ? entities.map((id) => this._renderEntity(id)).join("")
      : `<div class="hint">Kies een of meer teams in de kaartinstellingen.</div>`;

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card ${header ? `header="${esc(header)}"` : ""}>
        <div class="card-content">${body}</div>
      </ha-card>
    `;
  }

  _renderEntity(entityId) {
    const stateObj = this._hass.states[entityId];

    if (!stateObj) {
      return `
        <div class="team-container"><div class="team">
          <div class="team-name">Entiteit '${esc(entityId)}' nu niet aanwezig</div>
        </div></div>`;
    }

    const a = stateObj.attributes;
    if (!a.home || !a.away) {
      return `
        <div class="team-container"><div class="team">
          <div class="team-name">${esc(a.friendly_name)}</div>
          <div class="match-city">Geen wedstrijd gepland</div>
        </div></div>`;
    }

    const date = new Date(a.date);
    const formattedDate = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
    const formattedTime = `${pad(date.getHours())}:${pad(date.getMinutes())}`;

    const home = splitTeam(a.home.name);
    const away = splitTeam(a.away.name);
    const city = cityFromAddress(a.location?.facility?.address);
    const field = a.location?.field?.name ?? "";
    const facility = a.location?.facility ?? {};

    // Zaal (of geen veld bekend): sporthal + straat tonen i.p.v. het veld
    const place =
      isIndoor(a) || !field
        ? `<div class="match-field">${esc(prettyFacility(facility.name))}</div>
           <div class="match-address">${esc(streetFromAddress(facility.address))}</div>`
        : `<div class="match-field">${esc(field)}</div>`;

    return `
      <div class="team-container">
        <div class="team">
          <img src="${esc(a.home.logo)}" class="team-logo" alt="Logo thuisteam">
          <div class="team-name">${esc(home.club)}</div>
          <div class="team-name">${esc(home.team)}</div>
        </div>
        <div class="match-data">
          <div class="match-city">${esc(city)}</div>
          <div class="match-date">${formattedDate}</div>
          <div class="match-time">${formattedTime}</div>
          ${place}
        </div>
        <div class="team">
          <img src="${esc(a.away.logo)}" class="team-logo" alt="Logo uitteam">
          <div class="team-name">${esc(away.club)}</div>
          <div class="team-name">${esc(away.team)}</div>
        </div>
      </div>`;
  }
}

customElements.define("hockeynl-card", HockeyNLCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "hockeynl-card",
  name: "HockeyNL Card",
  description:
    "Card to display field hockey matches of HockeyWeerelt (Dutch Hockey league)",
  preview: true,
  documentationURL: "https://github.com/MadSnuif/hockeynl-card",
});

console.info(
  `%c HOCKEYNL-CARD %c v${CARD_VERSION} `,
  "color: white; background: #0a7d3b; font-weight: 700;",
  "color: #0a7d3b; background: white; font-weight: 700;"
);
