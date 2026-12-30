# The user's gestures, step by step

## 1. Do it yourself first

- Create a file, write a **non-secret** value in it, start or stop the application, run a check or tests: do it, then say in one line what you did.
- Leave to the user only: a **secret value** (it passes through their hands, reference `secrets/sans-conversation.md`), an **account** or a **setting at a provider** (website), a **test in the application** (test sheet), a **decision**.

## 2. The template of a requested action

In the conversation as in a file:

1. **Why**, in one sentence (« Les tests de parcours complets ont besoin d'un compte de test pour se connecter. »).
2. **Where**: the application (browser, VS Code, provider's site), and the file as a clickable link (`[.env.e2e](.env.e2e)`).
3. **The gestures, numbered**: exact menu or keyboard shortcut, button text in bold, what to type word for word. Copy the common gestures of § 4 as they are.
4. **What the user should see** when it worked.
5. **The check**: check by yourself (command, test), then say so.

## 3. An environment file (`.env`, `.env.local`, `.env.e2e`, `.env.test`…)

1. **Explain** in one sentence what the file is for and what reads it (the application, the journey tests…), and that it stays on the computer, outside Git.
2. **Create** each line with `pulse-aidd secrets preparer <NOM> --fichier <fichier>` (the file is created and kept outside Git).
3. **Fill in yourself** what is not secret (local address, port, name of a fictitious test account) and generate the secrets to invent (`pulse-aidd secrets generer <NOM> --fichier <fichier>`).
4. **Declare** each name in `.env.example`, with a comment saying what it is for and where to find its value, and in « Secrets et variables d'environnement » of `docs/technical.md`.
5. **For each value only the user can obtain**, give the § 2 template:
   - where to find it, screen by screen (provider's site, menu, button, from its official documentation);
   - « Ouvrez le fichier » (§ 4), « sur la ligne `NOM=`, collez la valeur juste après le signe `=`, sans espace ni guillemets », « Enregistrez », « Fermez l'onglet du fichier ».
6. **Check**: `pulse-aidd secrets verifier <NOM> --fichier <fichier>` for each name, then relaunch what needed it.

## 4. Common gestures, word for word

| Gesture | To write for the user |
|---|---|
| Open a terminal | « Dans VS Code, menu **Terminal** tout en haut, puis **Nouveau terminal** : un panneau s'ouvre en bas de la fenêtre. » |
| Start the application | « Dans ce terminal, tapez `<commande « lancer en local » de « Commandes du projet »>` puis appuyez sur **Entrée**. Attendez qu'une adresse comme `http://localhost:3000` s'affiche : l'application tourne. Laissez ce terminal ouvert pendant le test. » |
| Stop the application | « Cliquez dans le terminal où elle tourne, puis appuyez sur **Ctrl + C** (Mac : **Control + C**). » |
| Open an address | « Ouvrez votre navigateur, cliquez dans la barre d'adresse tout en haut, tapez `<adresse>` puis appuyez sur **Entrée**. » |
| Private browsing | « Ouvrez une fenêtre de navigation privée : **Ctrl + Maj + N** dans Chrome ou Edge, **Ctrl + Maj + P** dans Firefox (Mac : **Cmd** au lieu de **Ctrl**). Elle démarre sans connexion enregistrée. » |
| View at phone size | « Appuyez sur **F12** (Mac : **Cmd + Option + I**) : un panneau s'ouvre. Appuyez sur **Ctrl + Maj + M** (Mac : **Cmd + Maj + M**), puis choisissez un téléphone dans la liste en haut de la page. **F12** referme le panneau. » |
| See the page's errors | « **F12**, puis l'onglet **Console** : les lignes rouges sont des erreurs ; copiez-les dans la conversation. » |
| Open a project file | « Dans VS Code, appuyez sur **Ctrl + P** (Mac : **Cmd + P**), tapez `<nom du fichier>` puis **Entrée**. » |
| Save, close a file | « **Ctrl + S** pour enregistrer, **Ctrl + W** pour fermer l'onglet (Mac : **Cmd**). » |
| Reload the page without cache | « **Ctrl + Maj + R** (Mac : **Cmd + Maj + R**). » |

Write a gesture absent from this table with the same level of detail, from the tool's official documentation.
