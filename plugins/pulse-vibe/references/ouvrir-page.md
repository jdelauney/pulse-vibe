# Open a page in the browser

Open the file shown by the tool (« Page … : <chemin> ») through the Bash tool (in PowerShell: `Start-Process "<chemin>"`):
- Windows: `start "" "<chemin>"`;
- macOS: `open "<chemin>"`;
- Linux: `xdg-open "<chemin>"`.

On failure, show the full path and say: « Double-cliquez sur ce fichier pour l'ouvrir dans votre navigateur. »
