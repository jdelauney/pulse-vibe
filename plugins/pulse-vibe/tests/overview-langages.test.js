// Tests du lecteur commun de la visite sur une petite application réaliste par langage (TypeScript + Express + React,
// Python + FastAPI + SQLAlchemy, C# + ASP.NET + EF Core, Java + Spring + JPA, PHP + Laravel, Rust + Axum + sqlx,
// C++ + Qt + SQLite) : écrans, actions et adresses avec leur préfixe, leur protection et leur gestionnaire, tables
// déclarées et tables écrites par chaque action, classes et contrats, groupes.
// Lancer : node --test plugins/pulse-vibe/tests/overview-langages.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { collecter } = require("../scripts/overview/lecteur/index");

/** Une application par langage : { chemin: contenu }. */
const BANC = {
 "ts": {
  "package.json": "{\"name\":\"boutique\",\"dependencies\":{\"express\":\"^4\",\"react\":\"^18\",\"react-router-dom\":\"^6\",\"stripe\":\"^14\",\"pg\":\"^8\"}}",
  "tsconfig.json": "{\"compilerOptions\":{\"baseUrl\":\".\",\"paths\":{\"@/*\":[\"src/*\"]}}}",
  "server/index.ts": "import express from \"express\";\nimport { commandes } from \"./routes/commandes\";\nimport { requireAuth } from \"./auth\";\nconst app = express();\napp.use(express.json());\napp.use(\"/api/commandes\", requireAuth, commandes);\napp.listen(Number(process.env.PORT) || 3000);\n",
  "server/auth.ts": "import jwt from \"jsonwebtoken\";\nexport function requireAuth(req, res, next) { const t = req.headers.authorization; if (!t) return res.status(401).end(); req.user = jwt.verify(t, process.env.JWT_SECRET!); next(); }\n",
  "server/routes/commandes.ts": "import { Router } from \"express\";\nimport { CommandeService } from \"../services/CommandeService\";\nimport { PgCommandeRepository } from \"../db/PgCommandeRepository\";\nexport const commandes = Router();\nconst service = new CommandeService(new PgCommandeRepository());\ncommandes.get(\"/\", async (req, res) => res.json(await service.lister(req.user.id)));\ncommandes.post(\"/\", async (req, res) => { const c = await service.passer(req.user.id, req.body); res.status(201).json(c); });\ncommandes.delete(\"/:id\", async (req, res) => { await service.annuler(req.params.id); res.status(204).end(); });\n",
  "server/services/CommandeService.ts": "import type { CommandeRepository } from \"../ports/CommandeRepository\";\nimport Stripe from \"stripe\";\nexport class CommandeService {\n  private stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);\n  constructor(private readonly repo: CommandeRepository) {}\n  async lister(client: string) { return this.repo.parClient(client); }\n  async passer(client: string, panier: { lignes: { prix: number; qte: number }[] }) {\n    if (!panier.lignes.length) throw new Error(\"panier vide\");\n    let total = 0;\n    for (const l of panier.lignes) { if (l.qte <= 0 || l.prix < 0) throw new Error(\"ligne\"); total += l.prix * l.qte; }\n    const p = await this.stripe.paymentIntents.create({ amount: total, currency: \"eur\" });\n    return this.repo.creer({ client, total, statut: p.status === \"succeeded\" ? \"payee\" : \"en_attente\" });\n  }\n  async annuler(id: string) { const c = await this.repo.get(id); if (c && c.statut !== \"expediee\") await this.repo.changerStatut(id, \"annulee\"); }\n}\n",
  "server/ports/CommandeRepository.ts": "export interface CommandeRepository {\n  parClient(client: string): Promise<Commande[]>;\n  creer(c: NouvelleCommande): Promise<Commande>;\n  get(id: string): Promise<Commande | null>;\n  changerStatut(id: string, statut: string): Promise<void>;\n}\n",
  "server/db/PgCommandeRepository.ts": "import { Pool } from \"pg\";\nimport type { CommandeRepository } from \"../ports/CommandeRepository\";\nconst pool = new Pool({ connectionString: process.env.DATABASE_URL });\nexport class PgCommandeRepository implements CommandeRepository {\n  async parClient(client: string) { return (await pool.query(\"SELECT * FROM commandes WHERE client_id = $1\", [client])).rows; }\n  async creer(c) { return (await pool.query(\"INSERT INTO commandes (client_id, total, statut) VALUES ($1, $2, $3) RETURNING *\", [c.client, c.total, c.statut])).rows[0]; }\n  async get(id: string) { return (await pool.query(\"SELECT * FROM commandes WHERE id = $1\", [id])).rows[0] ?? null; }\n  async changerStatut(id: string, statut: string) { await pool.query(\"UPDATE commandes SET statut = $1 WHERE id = $2\", [statut, id]); }\n}\n",
  "db/schema.sql": "CREATE TABLE clients (id UUID PRIMARY KEY, email TEXT NOT NULL UNIQUE, nom TEXT);\nCREATE TABLE commandes (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  client_id UUID NOT NULL REFERENCES clients(id),\n  total INTEGER NOT NULL,\n  statut TEXT NOT NULL CHECK (statut IN ('en_attente', 'payee', 'expediee', 'annulee'))\n);\n",
  "src/main.tsx": "import { createRoot } from \"react-dom/client\";\nimport { BrowserRouter, Routes, Route } from \"react-router-dom\";\nimport { CataloguePage } from \"@/pages/CataloguePage\";\nimport { PanierPage } from \"@/pages/PanierPage\";\ncreateRoot(document.getElementById(\"root\")!).render(<BrowserRouter><Routes><Route path=\"/\" element={<CataloguePage />} /><Route path=\"/panier\" element={<PanierPage />} /></Routes></BrowserRouter>);\n",
  "src/pages/CataloguePage.tsx": "export function CataloguePage() { return <h1>Catalogue</h1>; }\n",
  "src/pages/PanierPage.tsx": "import { useState } from \"react\";\nimport { api } from \"@/lib/api\";\nexport function PanierPage() {\n  const [ok, setOk] = useState(false);\n  const commander = async () => { await api.post(\"/api/commandes\", {}); setOk(true); };\n  return <button onClick={commander}>{ok ? \"Merci\" : \"Commander\"}</button>;\n}\n",
  "src/lib/api.ts": "export const api = { post: (url: string, body: unknown) => fetch(url, { method: \"POST\", body: JSON.stringify(body) }), get: (url: string) => fetch(url) };\nconst base = import.meta.env.VITE_API_URL;\n"
 },
 "python": {
  "pyproject.toml": "[project]\nname = \"bibliotheque\"\ndependencies = [\"fastapi\", \"sqlalchemy\", \"sendgrid\", \"pydantic\"]\n",
  "app/main.py": "from fastapi import FastAPI, Depends\nfrom app.routers import livres, emprunts\nfrom app.config import settings\n\napp = FastAPI(title=\"Bibliothèque\")\napp.include_router(livres.router, prefix=\"/livres\")\napp.include_router(emprunts.router, prefix=\"/emprunts\")\n",
  "app/config.py": "import os\n\nclass Settings:\n    database_url = os.environ[\"DATABASE_URL\"]\n    sendgrid_key = os.getenv(\"SENDGRID_API_KEY\")\n\nsettings = Settings()\n",
  "app/models.py": "from sqlalchemy import Column, Integer, String, ForeignKey, Enum\nfrom sqlalchemy.orm import declarative_base, relationship\n\nBase = declarative_base()\n\nclass Livre(Base):\n    __tablename__ = \"livres\"\n    id = Column(Integer, primary_key=True)\n    titre = Column(String(200), nullable=False)\n    isbn = Column(String(13), unique=True)\n\nclass Emprunt(Base):\n    __tablename__ = \"emprunts\"\n    id = Column(Integer, primary_key=True)\n    livre_id = Column(Integer, ForeignKey(\"livres.id\"), nullable=False)\n    statut = Column(Enum(\"en_cours\", \"rendu\", \"en_retard\", name=\"statut_emprunt\"), nullable=False)\n",
  "app/routers/livres.py": "from fastapi import APIRouter, Depends\nfrom app.services.catalogue import Catalogue\nfrom app.deps import utilisateur_courant\n\nrouter = APIRouter()\n\n@router.get(\"/\")\ndef lister(cat: Catalogue = Depends()):\n    return cat.tous()\n\n@router.post(\"/\", dependencies=[Depends(utilisateur_courant)])\ndef ajouter(titre: str, isbn: str, cat: Catalogue = Depends()):\n    return cat.ajouter(titre, isbn)\n",
  "app/routers/emprunts.py": "from fastapi import APIRouter, Depends\nfrom app.services.emprunts import ServiceEmprunts\nfrom app.deps import utilisateur_courant\n\nrouter = APIRouter()\n\n@router.post(\"/{livre_id}\")\ndef emprunter(livre_id: int, user=Depends(utilisateur_courant), svc: ServiceEmprunts = Depends()):\n    return svc.emprunter(livre_id, user)\n\n@router.put(\"/{emprunt_id}/retour\")\ndef rendre(emprunt_id: int, user=Depends(utilisateur_courant), svc: ServiceEmprunts = Depends()):\n    return svc.rendre(emprunt_id)\n",
  "app/services/catalogue.py": "from app.models import Livre\nfrom app.db import session\n\nclass Catalogue:\n    def tous(self):\n        return session.query(Livre).all()\n\n    def ajouter(self, titre: str, isbn: str) -> Livre:\n        if len(isbn) != 13 or not isbn.isdigit():\n            raise ValueError(\"isbn\")\n        livre = Livre(titre=titre, isbn=isbn)\n        session.add(livre)\n        session.commit()\n        return livre\n",
  "app/services/emprunts.py": "from typing import Protocol\nfrom app.models import Emprunt\nfrom app.db import session\n\nclass Notifieur(Protocol):\n    def envoyer(self, a: str, texte: str) -> None: ...\n\nclass ServiceEmprunts:\n    def __init__(self, notifieur: Notifieur):\n        self.notifieur = notifieur\n\n    def emprunter(self, livre_id, user):\n        e = Emprunt(livre_id=livre_id, statut=\"en_cours\")\n        session.add(e)\n        session.commit()\n        self.notifieur.envoyer(user.email, \"Bonne lecture\")\n        return e\n\n    def rendre(self, emprunt_id):\n        e = session.get(Emprunt, emprunt_id)\n        if e is None:\n            return None\n        e.statut = \"rendu\"\n        session.commit()\n        return e\n",
  "app/db.py": "from sqlalchemy import create_engine\nfrom sqlalchemy.orm import Session\nfrom app.config import settings\nsession = Session(create_engine(settings.database_url))\n",
  "app/deps.py": "def utilisateur_courant():\n    pass\n",
  "app/notifs/sendgrid_notifieur.py": "import requests\nfrom app.services.emprunts import Notifieur\n\nclass SendgridNotifieur(Notifieur):\n    def envoyer(self, a: str, texte: str) -> None:\n        requests.post(\"https://api.sendgrid.com/v3/mail/send\", json={\"to\": a, \"text\": texte})\n",
  "tests/test_catalogue.py": "from app.services.catalogue import Catalogue\ndef test_ajouter():\n    \"\"\"US-001-1\"\"\"\n    assert Catalogue\n"
 },
 "csharp": {
  "Reservations.Api/Reservations.Api.csproj": "<Project Sdk=\"Microsoft.NET.Sdk.Web\"><ItemGroup><PackageReference Include=\"Microsoft.EntityFrameworkCore\" Version=\"8.0.0\" /><PackageReference Include=\"Twilio\" Version=\"6.0.0\" /></ItemGroup></Project>",
  "Reservations.Api/Program.cs": "using Reservations.Api.Data;\nusing Reservations.Api.Services;\n\nvar builder = WebApplication.CreateBuilder(args);\nbuilder.Services.AddDbContext<AppDbContext>();\nbuilder.Services.AddScoped<IReservationService, ReservationService>();\nvar app = builder.Build();\napp.MapGet(\"/health\", () => \"ok\");\napp.MapControllers();\napp.Run();\n",
  "Reservations.Api/Controllers/ReservationsController.cs": "using Microsoft.AspNetCore.Authorization;\nusing Microsoft.AspNetCore.Mvc;\nusing Reservations.Api.Services;\nusing Reservations.Api.Models;\n\nnamespace Reservations.Api.Controllers;\n\n[ApiController]\n[Route(\"api/reservations\")]\npublic class ReservationsController : ControllerBase\n{\n    private readonly IReservationService _service;\n\n    public ReservationsController(IReservationService service)\n    {\n        _service = service;\n    }\n\n    [HttpGet]\n    public async Task<IActionResult> Lister() => Ok(await _service.ListerAsync());\n\n    [Authorize]\n    [HttpPost]\n    public async Task<IActionResult> Creer([FromBody] NouvelleReservation demande)\n    {\n        if (demande.Places <= 0 || demande.Places > 12) return BadRequest();\n        var r = await _service.CreerAsync(demande);\n        return Created($\"/api/reservations/{r.Id}\", r);\n    }\n\n    [Authorize(Roles = \"Admin\")]\n    [HttpDelete(\"{id}\")]\n    public async Task<IActionResult> Annuler(int id)\n    {\n        await _service.AnnulerAsync(id);\n        return NoContent();\n    }\n}\n",
  "Reservations.Api/Services/IReservationService.cs": "using Reservations.Api.Models;\nnamespace Reservations.Api.Services;\npublic interface IReservationService\n{\n    Task<List<Reservation>> ListerAsync();\n    Task<Reservation> CreerAsync(NouvelleReservation demande);\n    Task AnnulerAsync(int id);\n}\n",
  "Reservations.Api/Services/ReservationService.cs": "using Microsoft.EntityFrameworkCore;\nusing Reservations.Api.Data;\nusing Reservations.Api.Models;\nnamespace Reservations.Api.Services;\npublic class ReservationService : IReservationService\n{\n    private readonly AppDbContext _db;\n    private readonly ISmsSender _sms;\n    public ReservationService(AppDbContext db, ISmsSender sms) { _db = db; _sms = sms; }\n    public Task<List<Reservation>> ListerAsync() => _db.Reservations.ToListAsync();\n    public async Task<Reservation> CreerAsync(NouvelleReservation demande)\n    {\n        var r = new Reservation { Nom = demande.Nom, Places = demande.Places, Statut = StatutReservation.Confirmee };\n        _db.Reservations.Add(r);\n        await _db.SaveChangesAsync();\n        await _sms.EnvoyerAsync(demande.Telephone, \"Réservation confirmée\");\n        return r;\n    }\n    public async Task AnnulerAsync(int id)\n    {\n        var r = await _db.Reservations.FindAsync(id);\n        if (r is null) return;\n        r.Statut = StatutReservation.Annulee;\n        await _db.SaveChangesAsync();\n    }\n}\n",
  "Reservations.Api/Services/ISmsSender.cs": "namespace Reservations.Api.Services;\npublic interface ISmsSender { Task EnvoyerAsync(string numero, string texte); }\n",
  "Reservations.Api/Services/TwilioSmsSender.cs": "using Twilio;\nnamespace Reservations.Api.Services;\npublic class TwilioSmsSender : ISmsSender\n{\n    private readonly string _sid = Environment.GetEnvironmentVariable(\"TWILIO_ACCOUNT_SID\");\n    public Task EnvoyerAsync(string numero, string texte) { return Task.CompletedTask; }\n}\n",
  "Reservations.Api/Models/Reservation.cs": "namespace Reservations.Api.Models;\npublic enum StatutReservation { Confirmee, Annulee, Honoree }\npublic class Reservation\n{\n    public int Id { get; set; }\n    public string Nom { get; set; } = \"\";\n    public int Places { get; set; }\n    public StatutReservation Statut { get; set; }\n}\npublic record NouvelleReservation(string Nom, int Places, string Telephone);\n",
  "Reservations.Api/Data/AppDbContext.cs": "using Microsoft.EntityFrameworkCore;\nusing Reservations.Api.Models;\nnamespace Reservations.Api.Data;\npublic class AppDbContext : DbContext\n{\n    public DbSet<Reservation> Reservations => Set<Reservation>();\n    public DbSet<Table> Tables { get; set; }\n}\n",
  "Reservations.Web/Pages/Index.cshtml": "@page\n<h1>Réservez</h1>\n",
  "Reservations.Web/Pages/Index.cshtml.cs": "using Microsoft.AspNetCore.Mvc.RazorPages;\nnamespace Reservations.Web.Pages;\npublic class IndexModel : PageModel { public void OnGet() { } }\n"
 },
 "java": {
  "pom.xml": "<project><dependencies><dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency><dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-jpa</artifactId></dependency><dependency><groupId>com.stripe</groupId><artifactId>stripe-java</artifactId></dependency></dependencies></project>",
  "src/main/java/com/acme/stock/StockApplication.java": "package com.acme.stock;\nimport org.springframework.boot.SpringApplication;\nimport org.springframework.boot.autoconfigure.SpringBootApplication;\n@SpringBootApplication\npublic class StockApplication { public static void main(String[] args) { SpringApplication.run(StockApplication.class, args); } }\n",
  "src/main/java/com/acme/stock/produit/ProduitController.java": "package com.acme.stock.produit;\n\nimport org.springframework.web.bind.annotation.*;\nimport org.springframework.security.access.prepost.PreAuthorize;\nimport java.util.List;\n\n@RestController\n@RequestMapping(\"/api/produits\")\npublic class ProduitController {\n    private final ProduitService service;\n\n    public ProduitController(ProduitService service) {\n        this.service = service;\n    }\n\n    @GetMapping\n    public List<Produit> lister() {\n        return service.lister();\n    }\n\n    @PostMapping\n    @PreAuthorize(\"hasRole('ADMIN')\")\n    public Produit creer(@RequestBody NouveauProduit demande) {\n        return service.creer(demande.nom(), demande.quantite());\n    }\n\n    @PatchMapping(\"/{id}/stock\")\n    public Produit ajuster(@PathVariable Long id, @RequestParam int delta) {\n        return service.ajuster(id, delta);\n    }\n}\n",
  "src/main/java/com/acme/stock/produit/ProduitService.java": "package com.acme.stock.produit;\n\nimport org.springframework.stereotype.Service;\nimport java.util.List;\n\n@Service\npublic class ProduitService {\n    private final ProduitRepository repo;\n    private final AlerteStock alertes;\n\n    public ProduitService(ProduitRepository repo, AlerteStock alertes) {\n        this.repo = repo;\n        this.alertes = alertes;\n    }\n\n    public List<Produit> lister() {\n        return repo.findAll();\n    }\n\n    public Produit creer(String nom, int quantite) {\n        if (quantite < 0) {\n            throw new IllegalArgumentException(\"quantite\");\n        }\n        return repo.save(new Produit(nom, quantite));\n    }\n\n    public Produit ajuster(Long id, int delta) {\n        Produit p = repo.findById(id).orElseThrow();\n        p.setQuantite(p.getQuantite() + delta);\n        if (p.getQuantite() < 5 && delta < 0) {\n            alertes.prevenir(p);\n        }\n        return repo.save(p);\n    }\n}\n",
  "src/main/java/com/acme/stock/produit/ProduitRepository.java": "package com.acme.stock.produit;\nimport org.springframework.data.jpa.repository.JpaRepository;\npublic interface ProduitRepository extends JpaRepository<Produit, Long> {\n    List<Produit> findByQuantiteLessThan(int seuil);\n}\n",
  "src/main/java/com/acme/stock/produit/Produit.java": "package com.acme.stock.produit;\n\nimport jakarta.persistence.*;\n\n@Entity\n@Table(name = \"produits\")\npublic class Produit {\n    @Id\n    @GeneratedValue\n    private Long id;\n\n    @Column(nullable = false)\n    private String nom;\n\n    private int quantite;\n\n    @Enumerated(EnumType.STRING)\n    private Etat etat;\n\n    protected Produit() {}\n\n    public Produit(String nom, int quantite) {\n        this.nom = nom;\n        this.quantite = quantite;\n    }\n\n    public int getQuantite() { return quantite; }\n    public void setQuantite(int q) { this.quantite = q; }\n}\n",
  "src/main/java/com/acme/stock/produit/Etat.java": "package com.acme.stock.produit;\npublic enum Etat { ACTIF, RETIRE }\n",
  "src/main/java/com/acme/stock/produit/NouveauProduit.java": "package com.acme.stock.produit;\npublic record NouveauProduit(String nom, int quantite) {}\n",
  "src/main/java/com/acme/stock/alerte/AlerteStock.java": "package com.acme.stock.alerte;\nimport com.acme.stock.produit.Produit;\npublic interface AlerteStock { void prevenir(Produit p); }\n",
  "src/main/java/com/acme/stock/alerte/AlerteParMail.java": "package com.acme.stock.alerte;\n\nimport com.acme.stock.produit.Produit;\nimport org.springframework.stereotype.Component;\n\n@Component\npublic class AlerteParMail implements AlerteStock {\n    private final String cle = System.getenv(\"MAILGUN_API_KEY\");\n\n    @Override\n    public void prevenir(Produit p) {\n    }\n}\n",
  "src/main/resources/application.properties": "spring.datasource.url=${DATABASE_URL}\n",
  "src/test/java/com/acme/stock/produit/ProduitServiceTest.java": "package com.acme.stock.produit;\nclass ProduitServiceTest { }\n"
 },
 "php": {
  "composer.json": "{\"require\":{\"laravel/framework\":\"^11\",\"stripe/stripe-php\":\"^13\"},\"autoload\":{\"psr-4\":{\"App\\\\\":\"app/\"}}}",
  "routes/web.php": "<?php\nuse App\\Http\\Controllers\\ArticleController;\nuse Illuminate\\Support\\Facades\\Route;\n\nRoute::get('/', [ArticleController::class, 'index']);\nRoute::get('/articles/{article}', [ArticleController::class, 'show']);\nRoute::middleware('auth')->group(function () {\n    Route::post('/articles', [ArticleController::class, 'store']);\n    Route::delete('/articles/{article}', [ArticleController::class, 'destroy']);\n});\n",
  "app/Http/Controllers/ArticleController.php": "<?php\n\nnamespace App\\Http\\Controllers;\n\nuse App\\Models\\Article;\nuse App\\Services\\Publication;\nuse Illuminate\\Http\\Request;\n\nclass ArticleController extends Controller\n{\n    public function __construct(private Publication $publication)\n    {\n    }\n\n    public function index()\n    {\n        return view('articles.index', ['articles' => Article::where('statut', 'publie')->get()]);\n    }\n\n    public function show(Article $article)\n    {\n        return view('articles.show', compact('article'));\n    }\n\n    public function store(Request $request)\n    {\n        $data = $request->validate(['titre' => 'required|max:200', 'corps' => 'required']);\n        $article = $this->publication->publier($data['titre'], $data['corps']);\n        return redirect(\"/articles/{$article->id}\");\n    }\n\n    public function destroy(Article $article)\n    {\n        if ($article->statut === 'archive') {\n            abort(409);\n        }\n        $article->delete();\n        return redirect('/');\n    }\n}\n",
  "app/Services/Publication.php": "<?php\nnamespace App\\Services;\n\nuse App\\Models\\Article;\nuse App\\Contracts\\Notifieur;\n\nclass Publication\n{\n    public function __construct(private Notifieur $notifieur) {}\n\n    public function publier(string $titre, string $corps): Article\n    {\n        $a = Article::create(['titre' => $titre, 'corps' => $corps, 'statut' => 'publie']);\n        $this->notifieur->notifier(\"Nouvel article : $titre\");\n        return $a;\n    }\n}\n",
  "app/Contracts/Notifieur.php": "<?php\nnamespace App\\Contracts;\ninterface Notifieur\n{\n    public function notifier(string $texte): void;\n}\n",
  "app/Models/Article.php": "<?php\nnamespace App\\Models;\nuse Illuminate\\Database\\Eloquent\\Model;\nclass Article extends Model\n{\n    protected $fillable = ['titre', 'corps', 'statut'];\n}\n",
  "database/migrations/2024_01_01_000000_create_articles_table.php": "<?php\nuse Illuminate\\Database\\Migrations\\Migration;\nuse Illuminate\\Database\\Schema\\Blueprint;\nuse Illuminate\\Support\\Facades\\Schema;\nreturn new class extends Migration {\n    public function up(): void\n    {\n        Schema::create('articles', function (Blueprint $table) {\n            $table->id();\n            $table->string('titre', 200);\n            $table->text('corps');\n            $table->enum('statut', ['brouillon', 'publie', 'archive'])->default('brouillon');\n            $table->foreignId('auteur_id')->constrained('users');\n            $table->timestamps();\n        });\n    }\n};\n",
  "config/services.php": "<?php\nreturn ['stripe' => ['secret' => env('STRIPE_SECRET')]];\n",
  "resources/views/articles/index.blade.php": "<h1>Articles</h1>\n"
 },
 "rust": {
  "Cargo.toml": "[package]\nname = \"agenda\"\n[dependencies]\naxum = \"0.7\"\nsqlx = { version = \"0.7\", features = [\"postgres\"] }\ntokio = \"1\"\nreqwest = \"0.12\"\n",
  "src/main.rs": "mod routes;\nmod domaine;\nmod depot;\n\nuse axum::{routing::{get, post, delete}, Router};\n\n#[tokio::main]\nasync fn main() {\n    let url = std::env::var(\"DATABASE_URL\").expect(\"DATABASE_URL\");\n    let app = Router::new()\n        .route(\"/rdv\", get(routes::lister).post(routes::prendre))\n        .route(\"/rdv/:id\", delete(routes::annuler));\n    axum::serve(listener, app).await.unwrap();\n}\n",
  "src/routes.rs": "use axum::{extract::{Path, State}, Json};\nuse crate::domaine::{Agenda, NouveauRdv};\nuse crate::depot::PgDepot;\n\npub async fn lister(State(agenda): State<Agenda<PgDepot>>) -> Json<Vec<Rdv>> {\n    Json(agenda.lister().await)\n}\n\npub async fn prendre(State(agenda): State<Agenda<PgDepot>>, Json(demande): Json<NouveauRdv>) -> Result<Json<Rdv>, Erreur> {\n    agenda.prendre(demande).await.map(Json)\n}\n\npub async fn annuler(State(agenda): State<Agenda<PgDepot>>, Path(id): Path<i64>) -> Result<(), Erreur> {\n    agenda.annuler(id).await\n}\n",
  "src/domaine.rs": "pub trait Depot {\n    async fn creneaux_pris(&self, jour: Date) -> Vec<Creneau>;\n    async fn enregistrer(&self, rdv: &NouveauRdv) -> Result<Rdv, Erreur>;\n}\n\npub struct Agenda<D: Depot> {\n    depot: D,\n}\n\nimpl<D: Depot> Agenda<D> {\n    pub fn new(depot: D) -> Self {\n        Self { depot }\n    }\n\n    pub async fn prendre(&self, demande: NouveauRdv) -> Result<Rdv, Erreur> {\n        let pris = self.depot.creneaux_pris(demande.jour).await;\n        if pris.iter().any(|c| c.chevauche(&demande.creneau)) {\n            return Err(Erreur::Pris);\n        }\n        match demande.duree {\n            0 => Err(Erreur::Duree),\n            d if d > 120 => Err(Erreur::Duree),\n            _ => self.depot.enregistrer(&demande).await,\n        }\n    }\n\n    pub async fn lister(&self) -> Vec<Rdv> { vec![] }\n\n    pub async fn annuler(&self, id: i64) -> Result<(), Erreur> { Ok(()) }\n}\n",
  "src/depot.rs": "use sqlx::PgPool;\nuse crate::domaine::Depot;\n\npub struct PgDepot {\n    pool: PgPool,\n}\n\nimpl Depot for PgDepot {\n    async fn creneaux_pris(&self, jour: Date) -> Vec<Creneau> {\n        sqlx::query_as(\"SELECT debut, fin FROM rendez_vous WHERE jour = $1\").bind(jour).fetch_all(&self.pool).await.unwrap()\n    }\n    async fn enregistrer(&self, rdv: &NouveauRdv) -> Result<Rdv, Erreur> {\n        sqlx::query_as(\"INSERT INTO rendez_vous (jour, debut, fin, statut) VALUES ($1, $2, $3, 'confirme') RETURNING *\").fetch_one(&self.pool).await.map_err(Erreur::from)\n    }\n}\n",
  "migrations/20240101_init.sql": "CREATE TABLE rendez_vous (id BIGSERIAL PRIMARY KEY, jour DATE NOT NULL, debut TIME NOT NULL, fin TIME NOT NULL, statut TEXT NOT NULL CHECK (statut IN ('confirme','annule')));\n"
 },
 "cpp": {
  "CMakeLists.txt": "project(caisse)\nfind_package(Qt6 REQUIRED COMPONENTS Widgets Sql)\nadd_executable(caisse src/main.cpp src/ui/MainWindow.cpp src/core/Caisse.cpp src/data/SqliteVentes.cpp)\n",
  "src/main.cpp": "#include <QApplication>\n#include \"ui/MainWindow.h\"\n\nint main(int argc, char *argv[]) {\n    QApplication app(argc, argv);\n    MainWindow w;\n    w.show();\n    return app.exec();\n}\n",
  "src/ui/MainWindow.h": "#pragma once\n#include <QMainWindow>\n#include \"../core/Caisse.h\"\n\nclass MainWindow : public QMainWindow {\n    Q_OBJECT\npublic:\n    explicit MainWindow(QWidget *parent = nullptr);\nprivate slots:\n    void encaisser();\nprivate:\n    Caisse *caisse;\n};\n",
  "src/ui/MainWindow.cpp": "#include \"MainWindow.h\"\n#include \"../data/SqliteVentes.h\"\n\nMainWindow::MainWindow(QWidget *parent) : QMainWindow(parent) {\n    caisse = new Caisse(new SqliteVentes(\"caisse.db\"));\n}\n\nvoid MainWindow::encaisser() {\n    caisse->vendre(42, 2);\n}\n",
  "src/ui/ReglagesDialog.h": "#pragma once\n#include <QDialog>\nclass ReglagesDialog : public QDialog {\n    Q_OBJECT\npublic:\n    explicit ReglagesDialog(QWidget *parent = nullptr);\n};\n",
  "src/core/Ventes.h": "#pragma once\n#include <string>\n\nclass Ventes {\npublic:\n    virtual ~Ventes() = default;\n    virtual void enregistrer(int produit, int quantite, double montant) = 0;\n    virtual double totalDuJour() const = 0;\n};\n",
  "src/core/Caisse.h": "#pragma once\n#include \"Ventes.h\"\n\nclass Caisse {\npublic:\n    explicit Caisse(Ventes *ventes);\n    double vendre(int produit, int quantite);\nprivate:\n    Ventes *ventes;\n};\n",
  "src/core/Caisse.cpp": "#include \"Caisse.h\"\n#include <stdexcept>\n\nCaisse::Caisse(Ventes *ventes) : ventes(ventes) {}\n\ndouble Caisse::vendre(int produit, int quantite) {\n    if (quantite <= 0 || produit < 0) {\n        throw std::invalid_argument(\"quantite\");\n    }\n    double prix = quantite > 10 ? 9.5 : 10.0;\n    for (int i = 0; i < quantite; ++i) {\n        if (i % 5 == 4) prix -= 0.5;\n    }\n    ventes->enregistrer(produit, quantite, prix * quantite);\n    return prix * quantite;\n}\n",
  "src/data/SqliteVentes.h": "#pragma once\n#include \"../core/Ventes.h\"\n#include <sqlite3.h>\n\nclass SqliteVentes : public Ventes {\npublic:\n    explicit SqliteVentes(const char *chemin);\n    void enregistrer(int produit, int quantite, double montant) override;\n    double totalDuJour() const override;\nprivate:\n    sqlite3 *db;\n};\n",
  "src/data/SqliteVentes.cpp": "#include \"SqliteVentes.h\"\n#include <cstdlib>\n\nSqliteVentes::SqliteVentes(const char *chemin) {\n    sqlite3_open(chemin, &db);\n    sqlite3_exec(db, \"CREATE TABLE IF NOT EXISTS ventes (id INTEGER PRIMARY KEY, produit INTEGER NOT NULL, quantite INTEGER NOT NULL, montant REAL NOT NULL)\", nullptr, nullptr, nullptr);\n    const char *dossier = std::getenv(\"CAISSE_DOSSIER\");\n}\n\nvoid SqliteVentes::enregistrer(int produit, int quantite, double montant) {\n    sqlite3_exec(db, \"INSERT INTO ventes (produit, quantite, montant) VALUES (?, ?, ?)\", nullptr, nullptr, nullptr);\n}\n\ndouble SqliteVentes::totalDuJour() const {\n    sqlite3_exec(db, \"SELECT SUM(montant) FROM ventes WHERE date(cree) = date('now')\", nullptr, nullptr, nullptr);\n    return 0;\n}\n",
  "src/c/checksum.c": "#include \"checksum.h\"\n#include <stdint.h>\n\nuint32_t checksum(const uint8_t *data, size_t n) {\n    uint32_t s = 0;\n    for (size_t i = 0; i < n; i++) {\n        s = (s << 1) ^ data[i];\n        if (s & 0x80000000u) s ^= 0x04C11DB7u;\n    }\n    return s;\n}\n",
  "src/c/checksum.h": "#pragma once\n#include <stddef.h>\n#include <stdint.h>\nuint32_t checksum(const uint8_t *data, size_t n);\n"
 }
};

const lus = new Map();
/** Le résultat du lecteur commun sur l'application d'un langage (lu une fois). */
function lire(langage) {
  if (!lus.has(langage)) {
    const racine = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-langage-${langage}-`));
    for (const [f, t] of Object.entries(BANC[langage])) {
      fs.mkdirSync(path.dirname(path.join(racine, f)), { recursive: true });
      fs.writeFileSync(path.join(racine, f), t);
    }
    lus.set(langage, collecter({ racine, fichiers: Object.keys(BANC[langage]) }));
  }
  return lus.get(langage);
}
const element = (r, id) => {
  const e = r.elements.find((x) => x.id === id);
  assert.ok(e, `${id} attendu ; trouvés : ${r.elements.filter((x) => x.id.split(":")[0] === id.split(":")[0]).map((x) => x.id).join(", ")}`);
  return e;
};
const vers = (e, nature) => (e.relations || []).filter((x) => !nature || x.nature === nature).map((x) => x.vers);
const colonne = (t, nom) => t.details.colonnes.find((c) => c.nom === nom);

test("TypeScript : routeur Express monté sous /api/commandes avec sa protection ; l'écran appelle la seule action qu'il vise ; tables SQL écrites", () => {
  const r = lire("ts");
  const poster = element(r, "action:POST /api/commandes");
  assert.strictEqual(poster.sources[0].chemin, "server/routes/commandes.ts");
  assert.strictEqual(poster.details.acces, "une personne connectée", "requireAuth du montage");
  assert.ok(vers(poster, "ecrit").includes("table:commandes"), "l'action écrit par le service et le dépôt");
  assert.ok(element(r, "action:DELETE /api/commandes/:id") && element(r, "entree:/api/commandes"));
  assert.deepStrictEqual(vers(element(r, "ecran:PanierPage"), "appelle"), ["action:POST /api/commandes"], "client.post vise une seule action");
  assert.strictEqual(element(r, "ecran:CataloguePage").details.adresse, "/");
  assert.ok(!r.elements.some((e) => e.id === "ecran:/CataloguePage"), "pages/ sans Next.js : pas de routage par fichiers");
  assert.ok(!r.elements.some((e) => e.id.startsWith("action:") && e.sources[0].chemin.startsWith("src/")), "un appel client n'est pas une route");
  assert.ok(element(r, "classe:CommandeService").details.methodes.includes("passer(client, panier)"), "paramètre au type objet");
  assert.ok(vers(element(r, "classe:PgCommandeRepository"), "implemente").includes("port:CommandeRepository"));
  assert.deepStrictEqual(colonne(element(r, "table:commandes"), "statut").choix, ["en_attente", "payee", "expediee", "annulee"]);
  assert.ok(r.fichiers["src/pages/PanierPage.tsx"].includes("server/routes/commandes.ts"), "l'appel HTTP relie l'écran à la route");
});

test("Python : préfixes include_router, protection Depends(…), tables SQLAlchemy (Enum à choix) écrites par l'action", () => {
  const r = lire("python");
  const emprunter = element(r, "action:POST /emprunts/{livre_id}");
  assert.strictEqual(emprunter.details.acces, "une personne connectée");
  assert.ok(vers(emprunter, "ecrit").includes("table:emprunts"));
  assert.ok(!vers(emprunter, "appelle").includes("classe:Emprunt"), "la classe de modèle est là par sa table");
  assert.ok(element(r, "entree:/livres") && element(r, "action:POST /livres") && element(r, "action:PUT /emprunts/{emprunt_id}/retour"));
  const emprunts = element(r, "table:emprunts");
  assert.deepStrictEqual(colonne(emprunts, "statut").choix, ["en_cours", "rendu", "en_retard"]);
  assert.strictEqual(colonne(emprunts, "livre_id").vers, "livres");
  assert.strictEqual(colonne(element(r, "table:livres"), "titre").obligatoire, true, "String(200), nullable=False");
  assert.ok(vers(element(r, "classe:SendgridNotifieur")).includes("port:Notifieur"));
});

test("C# : contrôleur [Route] et [Authorize(Roles)], Razor Pages, table EF Core lue dans sa classe ; using limité aux types nommés", () => {
  const r = lire("csharp");
  assert.strictEqual(element(r, "action:DELETE /api/reservations/{id}").details.acces, "un administrateur");
  const creer = element(r, "action:POST /api/reservations");
  assert.strictEqual(creer.details.acces, "une personne connectée");
  assert.ok(vers(creer, "ecrit").includes("table:Reservations"), "le contrat mène à son implémentation, qui écrit");
  assert.ok(element(r, "entree:/health"));
  assert.strictEqual(element(r, "ecran:/").sources[0].chemin, "Reservations.Web/Pages/Index.cshtml");
  const t = element(r, "table:Reservations");
  assert.deepStrictEqual(colonne(t, "Statut").choix, ["Confirmee", "Annulee", "Honoree"]);
  assert.strictEqual(colonne(t, "Id").cle, true);
  assert.ok(!r.fichiers["Reservations.Api/Controllers/ReservationsController.cs"].includes("Reservations.Api/Services/TwilioSmsSender.cs"));
  assert.ok(vers(element(r, "classe:TwilioSmsSender"), "implemente").includes("port:ISmsSender"));
});

test("Java : Spring (@RequestMapping de classe, @PreAuthorize de la seule méthode), entité JPA complète, groupes par sous-paquet", () => {
  const r = lire("java");
  assert.strictEqual(element(r, "action:POST /api/produits").details.acces, "un administrateur");
  const ajuster = element(r, "action:PATCH /api/produits/{id}/stock");
  assert.strictEqual(ajuster.details.acces, undefined, "l'annotation de la méthode voisine ne compte pas");
  assert.ok(vers(ajuster, "ecrit").includes("table:produits"));
  const produits = element(r, "table:produits");
  assert.deepStrictEqual(produits.details.colonnes.map((c) => c.nom), ["id", "nom", "quantite", "etat"]);
  assert.deepStrictEqual([colonne(produits, "id").cle, colonne(produits, "id").type], [true, "nombre"]);
  assert.deepStrictEqual(colonne(produits, "etat").choix, ["ACTIF", "RETIRE"]);
  const groupes = new Set(Object.values(r.dependances.groupes));
  assert.ok(groupes.has("src/main/java/com/acme/stock/produit") && groupes.has("src/main/java/com/acme/stock/alerte"));
});

test("PHP : Laravel (pages de web.php, groupe middleware('auth'), gestionnaire du contrôleur), migration à choix, modèle Eloquent", () => {
  const r = lire("php");
  assert.strictEqual(element(r, "ecran:/articles/{article}").sources[0].chemin, "app/Http/Controllers/ArticleController.php");
  assert.ok(element(r, "ecran:/"));
  const publier = element(r, "action:POST /articles");
  assert.strictEqual(publier.details.acces, "une personne connectée", "groupe middleware('auth')");
  assert.strictEqual(publier.sources[0].chemin, "app/Http/Controllers/ArticleController.php");
  assert.ok(vers(publier, "ecrit").includes("table:articles"), "Article::create par le service");
  const articles = element(r, "table:articles");
  assert.deepStrictEqual(colonne(articles, "statut").choix, ["brouillon", "publie", "archive"]);
  assert.ok(colonne(articles, "created_at") && colonne(articles, "auteur_id"));
});

test("Rust : routes Axum par méthode avec leur gestionnaire, contrat et implémentation, table sqlx écrite", () => {
  const r = lire("rust");
  const prendre = element(r, "action:POST /rdv");
  assert.strictEqual(prendre.sources[0].chemin, "src/routes.rs");
  assert.ok(vers(prendre, "ecrit").includes("table:rendez_vous"));
  assert.strictEqual(element(r, "entree:/rdv").sources[0].chemin, "src/routes.rs");
  assert.ok(vers(element(r, "classe:PgDepot"), "implemente").includes("port:Depot"));
  assert.deepStrictEqual(colonne(element(r, "table:rendez_vous"), "statut").choix, ["confirme", "annule"]);
});

test("C++ : fenêtres Qt et leurs slots, classe abstraite pure en contrat, méthodes de l'en-tête, en-tête relié à son implémentation", () => {
  const r = lire("cpp");
  const encaisser = element(r, "action:MainWindow.encaisser");
  assert.ok(vers(element(r, "ecran:MainWindow"), "appelle").includes("action:MainWindow.encaisser"));
  assert.ok(vers(encaisser, "ecrit").includes("table:ventes"), "en-tête et implémentation comptent pour un pas");
  assert.ok(element(r, "ecran:ReglagesDialog"));
  assert.deepStrictEqual(element(r, "port:Ventes").details.methodes, ["enregistrer(produit, quantite, montant)", "totalDuJour()"]);
  assert.ok(vers(element(r, "classe:SqliteVentes"), "implemente").includes("port:Ventes"));
  assert.deepStrictEqual(element(r, "classe:Caisse").details.constructeur, ["ventes: Ventes *"]);
  assert.ok(r.dependances.mesures["src/core/Caisse.cpp"].some(([v, nom]) => nom === "vendre" && v > 1), "Caisse::vendre mesurée");
  assert.deepStrictEqual(r.dependances.enveloppes["src/core/Caisse.cpp"], ["src/core/Caisse.h"]);
  assert.ok(!Object.values(r.dependances.imports).flat().some((i) => /\.cpp$/.test(i.vers)), "aucune boucle d'imports en-tête ↔ implémentation");
});
