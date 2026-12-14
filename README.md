# Cadastre+

Une application web du cadastre français, plus rapide et plus moderne que le portail
cadastre.gouv.fr, qui en reprend toutes les fonctions principales :

- Carte interactive du plan cadastral (tuiles IGN, données DGFiP en open data)
- Recherche d'adresse, de commune et de parcelle (autocomplétion API BAN / geo.api.gouv.fr)
- Fiche parcelle : contenance, section, commune, numéro
- Limites communales, de sections et de parcelles superposables
- Mesures de distance et de surface sur le plan
- Export du plan en PNG / PDF (impression), export des données en GeoJSON / CSV
- Partage d'une vue par lien direct, favoris, mode sombre, vue satellite avec transparence

## Stack

React 18 + TypeScript + Vite, Leaflet, APIs publiques sans clé :

- IGN Géoplateforme (plan cadastral, orthophotos)
- API Adresse (BAN)
- API Carto (parcelles, sections)
- geo.api.gouv.fr (communes, limites administratives)

## Développement

```bash
npm install
npm run dev      # serveur de développement
npm run build    # build de production dans dist/
npm run preview  # sert le build
```

## Déploiement

Le build est statique : il peut être servi par n'importe quel hébergeur de fichiers
statiques (GitHub Pages, Netlify, etc.).

## Licence

Données cadastrales : Direction générale des Finances publiques (licence ouverte).
Code : MIT.
