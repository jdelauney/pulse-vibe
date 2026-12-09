# Ouvrir une page dans le navigateur

Ouvrir le fichier affiché par l'outil (par exemple « Page de comparaison : <chemin> » ou « Page de la visite : <chemin> ») avec la commande du système, par l'outil Bash (sous PowerShell : `Start-Process "<chemin>"`) :
- Windows : `start "" "<chemin>"` ;
- macOS : `open "<chemin>"` ;
- Linux : `xdg-open "<chemin>"`.

En cas d'échec, afficher le chemin complet et dire : « Double-cliquez sur ce fichier pour l'ouvrir dans votre navigateur. »
