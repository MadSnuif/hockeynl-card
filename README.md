# hockeynl-card
HA Card for dutch field hockey-league
This card wil show a home assistant sensor created with https://github.com/joosthoi1/hockey-team-tracker as a neat card. 

## How to install the card
Install the card via HACS is the best solution. Go to HACS tab and  and choose front-end, ... (marked yellow) and choose custom repositories
![HACS Frontend plugin selection screen](image.png)
Choose https://github.com/MadSnuif/hockeynl-card as repository and category Lovelace
Since it for now is a custom repository you have to download it with the button in Home Assistant.
![Card chooser HACS](image-1.png)
It will be added to the correct location for HACS cards.
As stated the card needs to have sensors created with https://github.com/joosthoi1/hockey-team-tracker. You can add your own sensors but you need to understand the underlaying API. A typical sensor would look somthing like:
![An example sensor](image-3.png)



## How to use the card
In Home Assistant add on your page a new card, and choose custom: HockeyNL Card
![alt text](image-4.png)
Add the sensors in code in the card:
for example two team sensors will need:


```yaml
type: custom:hockeynl-card
entities:
  - sensor.gouda_heren_1
  - sensor.gouda_dames_1
```


![alt text](image-5.png)

## New in 2.1
- Indoor season (zaalhockey): instead of the field, the card shows the sports hall and street address (e.g. *Sportcentrum De Mammoet*, *Calslaan 101*). Detected automatically from the sensor (`competition_period: Zaal`). The hall is also shown for outdoor matches when no field is known yet.

## New in 2.0
- **Visual editor**: pick the title and team sensors in the UI, no YAML needed anymore (YAML still works).
- **Visibility tab**: because the card now has a visual editor, Home Assistant shows the *Visibility* tab, so you can show/hide the card based on conditions (e.g. only on match days, only for certain users, only on mobile).
- **Layout tab / sections view**: the card supports resizing in the sections dashboard.
- **Live preview** in the card picker.
- New option `hide_title: true` to hide the title (`title: ''` still works too).
- The card only redraws when one of its own sensors changes (no more flickering logos).
- Requires Home Assistant 2024.11 or newer.

Example with a visibility condition (only show the card when a match is planned):
```yaml
type: custom:hockeynl-card
title: Gouda
entities:
  - sensor.gouda_heren_1
visibility:
  - condition: state
    entity: sensor.gouda_heren_1
    state: "OK"
```
## New in 1.02 
You can now change the card title with the added line title: in de card configuration. By setting title: '' (empty string) you can remove the title from the card.
Example:
```
type: custom:hockeynl-card
title: 'My Name'
entities:
   - sensor.gouda_heren_1
   - sensor.gouda_dames_1
```

Enjoy the card!
