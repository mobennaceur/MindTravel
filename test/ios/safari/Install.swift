import XCTest

/// Ce que fait une personne : elle ouvre la page dans Safari, joue, suit les étapes que la page affiche pour l'installer, ouvre le jeu depuis
/// son icône, pose un champ, change un réglage, ferme le jeu et retrouve sa cité. Le même téléphone est ensuite privé de réseau, puis passé en français.
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let page = ProcessInfo.processInfo.environment["PAGE"] ?? "https://mobennaceur.github.io/MindTravel/"
  let title = "Mind Travel"
  /// L'application s'ouvre avec son journal, et l'essai le recopie.
  var journalise = !(ProcessInfo.processInfo.environment["JOURNAL"] ?? "").isEmpty

  /// Les mots de la page, puis ceux des menus du téléphone, dans une langue.
  struct Words { let play, more, build, field, canal, place, done, world, settings, install, steps: String; let phone: [String] }
  let en = Words(play: "Play", more: "Continue", build: "Build", field: "Field", canal: "Canal", place: "Place", done: "Done", world: "Civilisations", settings: "Settings", install: "Install", steps: "In Safari", phone: ["Share", "Add to Home Screen", "Add"])
  let fr = Words(play: "Jouer", more: "Continuer", build: "Bâtir", field: "Champ", canal: "Canal", place: "Poser", done: "Terminé", world: "Civilisations", settings: "Réglages", install: "Installer", steps: "Dans Safari", phone: ["Partager", "Sur l’écran d’accueil", "Ajouter"])
  var count = 0

  // MARK: outils

  func shot(_ n: String) {
    count += 1
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = String(format: "%02d-%@", count, n)
    a.lifetime = .keepAlways
    add(a)
  }
  func say(_ s: String) { print("MINDTRAVEL \(s)") }
  func tree(_ app: XCUIApplication, _ n: String) { print("TREE \(n) >>>\n\(app.debugDescription)\n<<< TREE \(n)") }
  func rest(_ s: Double) { Thread.sleep(forTimeInterval: s) }
  func within(_ seconds: Double, _ f: () -> Bool) -> Bool {
    let end = Date().addingTimeInterval(seconds)
    repeat { if f() { return true }; rest(0.4) } while Date() < end
    return false
  }
  /// Où se trouve un élément, ou rien. Un élément qui vient de disparaître n'est pas une erreur : la page se redessine sans cesse.
  func place(_ e: XCUIElement) -> CGRect? {
    guard let s = try? e.snapshot(), s.frame.width > 1, s.frame.height > 1 else { return nil }
    return s.frame
  }
  /// Le milieu d'un bouton selon la page elle-même, avec « ?journal ». iOS annonce mal la place des boutons d'une feuille qui vient de s'ouvrir :
  /// « Leave » 94 points trop haut sur iOS 26.5, donc sur « Restart ». La page, elle, reçoit bien le doigt là où il se pose.
  func milieu(_ app: XCUIApplication, _ nom: String) -> CGPoint? {
    guard let s = try? marque(app).snapshot() else { return nil }
    for b in s.label.components(separatedBy: ";").dropFirst().reversed() {
      let p = b.components(separatedBy: "@")
      guard p.count == 2, straight(p[0]) == straight(nom) else { continue }
      let c = p[1].components(separatedBy: ",").compactMap(Double.init)
      if c.count == 2 { return CGPoint(x: s.frame.minX + c[0], y: s.frame.minY + c[1]) }
    }
    return nil
  }
  /// `nom` : le bouton est cherché par la page quand elle tient son journal, sinon par ce qu'en dit iOS.
  @discardableResult func touch(_ app: XCUIApplication, _ e: XCUIElement, _ seconds: Double = 8, nom: String? = nil) -> Bool {
    let all = app.frame
    var f: CGPoint?, avant: CGPoint?
    _ = within(seconds) {
      if journalise, let nom {
        // deux lectures égales : la feuille a fini d'arriver
        let p = milieu(app, nom)
        if p != nil, p == avant { f = p; return true }
        avant = p
        return false
      }
      if let r = place(e), all.contains(CGPoint(x: r.midX, y: r.midY)) { f = CGPoint(x: r.midX, y: r.midY); return true }
      return false
    }
    // par sa place : demander à iOS si l'élément se laisse toucher fait échouer l'essai quand la page se redessine à cet instant
    guard let r = f else { if journalise { say("rien à toucher, « \(nom ?? "?") »") }; return false }
    let dit = journalise ? place(e).map { "\(Int($0.midX)),\(Int($0.midY))" } ?? "rien" : ""
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: r.x, dy: r.y)).tap()
    if journalise {
      rest(1.2)
      say("touché « \(nom ?? "?") » en \(Int(r.x)),\(Int(r.y)), iOS le place en \(dit) ; la page a reçu : \(journal(app).suffix(300)) ; \(etat(app).prefix(70))")
    }
    return true
  }
  func straight(_ s: String) -> String { s.replacingOccurrences(of: "’", with: "'") }
  /// Un élément de la page qui porte ce texte, apostrophes droites ou courbes.
  func text(_ app: XCUIApplication, _ s: String) -> XCUIElement {
    app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", s, straight(s))).firstMatch
  }
  /// Un bouton de la page, par son nom exact. Un bouton à deux états (« Français », « English ») n'est pas rangé par iOS parmi les boutons : on cherche partout.
  func button(_ app: XCUIApplication, _ s: String) -> XCUIElement {
    app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR label == %@", s, straight(s))).firstMatch
  }
  /// Touche un bouton jusqu'à ce que la suite apparaisse.
  @discardableResult func reach(_ app: XCUIApplication, _ b: String, _ goal: XCUIElement, _ seconds: Double = 25) -> Bool {
    for _ in 0..<4 {
      touch(app, button(app, b), 10, nom: b)
      if goal.waitForExistence(timeout: seconds) { return true }
      if app == safari { closeTip() }
    }
    return goal.exists
  }
  func closeTip() {
    // l'astuce de Safari qui couvre parfois la page ; la refermer n'est pas l'objet de l'essai, donc un échec ici ne compte pas
    let x = safari.buttons["xmark.circle.fill"].firstMatch
    guard x.waitForExistence(timeout: 3), let f = place(x) else { return }
    safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
    rest(1)
  }
  func open(_ query: String) { safari.launch(); safari.open(URL(string: page + query)!) }
  func openIcon() -> Bool {
    let i = home.icons[title].firstMatch
    for k in 0..<6 {
      XCUIDevice.shared.press(.home)
      rest(1.5)
      if k > 1 { home.swipeLeft(); rest(1.5) }
      // par sa place : l'icône peut quitter l'écran entre le regard et le toucher, ce qui n'est pas une panne du jeu
      guard let f = place(i), home.frame.contains(CGPoint(x: f.midX, y: f.midY)) else { continue }
      home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
      if web.wait(for: .runningForeground, timeout: 40) { return true }
    }
    tree(home, "sans-icone")
    return false
  }

  /// Le jeu va-t-il jusqu'au bas de l'écran ? La dernière ligne de points ne doit être ni blanche ni d'une couleur unie sur plus de deux points
  /// de haut : une bande de la couleur de la page, ou l'écran d'une application qui s'ouvre, est plate.
  func fillsScreen() -> Bool {
    guard let img = XCUIScreen.main.screenshot().image.cgImage else { return false }
    let w = 80, h = 420
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let drawn = px.withUnsafeMutableBytes { b -> Bool in
      guard let c = CGContext(data: b.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                              space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
      c.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
      return true
    }
    var tons = Set<Int>()
    for y in (h - 22)..<(h - 8) { for x in 0..<w { let p = (y * w + x) * 4; tons.insert((Int(px[p]) >> 3) << 10 | (Int(px[p + 1]) >> 3) << 5 | Int(px[p + 2]) >> 3) } }
    say("bas de l'écran : \(tons.count) teintes")
    return drawn && tons.count > 5
  }

  // MARK: de Safari à l'écran d'accueil

  /// Les trois points, près de l'adresse. Leur nom change avec la langue : on les reconnaît à leur place, dernier bouton rond du bas.
  func dots() -> XCUICoordinate? {
    var got: [CGRect] = []
    let h = safari.frame.height
    func walk(_ e: XCUIElementSnapshot) {
      let f = e.frame
      if e.elementType == .button, f.midY > h - 100, f.midY < h - 20, f.width > 38, f.width < 66, f.height > 38, f.height < 66 { got.append(f) }
      e.children.forEach(walk)
    }
    _ = within(20) {
      got = []
      if let s = try? safari.snapshot() { walk(s) }
      return !got.isEmpty
    }
    got.sort { $0.minX < $1.minX }
    guard let f = got.last else {
      say("trois points cherchés à leur place habituelle")
      return safari.coordinate(withNormalizedOffset: CGVector(dx: 0.854, dy: 0.933))
    }
    return safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
  }
  /// Sur iOS 27, Partager est dans le menu de la page, à gauche de l'adresse, et les trois points ont disparu.
  func menu() -> XCUICoordinate? {
    guard ProcessInfo.processInfo.operatingSystemVersion.majorVersion >= 27 else { return dots() }
    let h = safari.frame.height
    for q in ["menu", "page"] {
      for b in safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", q)).allElementsBoundByIndex {
        guard let f = place(b), f.midY > h * 0.8, f.midX < safari.frame.width * 0.5 else { continue }
        say("menu de la page : « \(b.label) » en \(Int(f.midX)),\(Int(f.midY))")
        return safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
      }
    }
    say("menu de la page cherché à sa place habituelle")
    return safari.coordinate(withNormalizedOffset: CGVector(dx: 0.284, dy: 0.933))
  }
  func steps(_ w: [String], _ tag: String) -> (XCUIElement?, String) {
    guard let d = menu() else { return (nil, "pas de bouton à trois points") }
    d.tap()
    rest(1.5)
    shot(tag + "-points")
    // hors de la page, qui porte les mêmes mots
    let vu = NSPredicate(format: "label == %@", w[0])
    let ou = [safari.buttons, safari.menuItems, safari.cells, safari.collectionViews.buttons].map { $0.matching(vu).firstMatch }
    guard within(10, { ou.contains { $0.exists } }), let share = ou.first(where: { $0.exists }) else {
      tree(safari, "menu")
      return (nil, "pas de « \(w[0]) » dans le menu")
    }
    share.tap()
    rest(4)
    shot(tag + "-partager")
    let row = safari.cells.matching(NSPredicate(format: "label == %@ OR label == %@", w[1], straight(w[1]))).firstMatch
    _ = row.waitForExistence(timeout: 20)
    // la liste est parfois repliée derrière un bouton « View More »
    let plus = safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'view more' OR label CONTAINS[c] 'show more' OR label CONTAINS[c] 'voir plus' OR label CONTAINS[c] 'afficher plus'")).allElementsBoundByIndex.last
    if !(row.exists && row.isHittable), let plus, let f = place(plus) {
      say("bouton « \(plus.label) » en \(Int(f.midX)),\(Int(f.midY))")
      safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
      rest(2)
      shot(tag + "-plus")
    }
    for _ in 0..<8 where !(row.exists && row.isHittable) {
      safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.8)).press(forDuration: 0.05, thenDragTo: safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25)))
      rest(1.5)
    }
    shot(tag + "-liste")
    guard row.exists && row.isHittable else { return (nil, "pas de « \(w[1]) » dans la liste") }
    row.tap()
    let add = safari.buttons[w[2]].firstMatch
    guard within(90, { add.exists && add.isEnabled }) else { return (nil, "pas de « \(w[2]) »") }
    rest(1)
    shot(tag + "-ajouter")
    return (add, "")
  }
  /// La page nomme les mots du téléphone : on vérifie qu'elle les affiche, puis qu'ils existent vraiment dans les menus.
  func follow(_ w: Words, _ tag: String, _ query: String) -> XCUIElement? {
    for k in 0..<3 {
      // l'astuce de Safari couvre la page et avale les touchers : on la referme avant tout
      _ = within(180) { self.button(self.safari, w.settings).exists }
      closeTip()
      // la machine d'essai perd parfois le réseau : la page est alors redemandée
      var here = chezSoi(safari, w)
      for n in 1...3 where !here {
        say("\(tag) : la page n'est pas là, demande numéro \(n + 1)")
        safari.terminate()
        rest(10)
        open(query)
        here = chezSoi(safari, w)
      }
      guard here else {
        shot("\(tag)-sans-titre")
        tree(safari, "titre")
        XCTFail("\(tag) : la page ne propose pas l'installation")
        return nil
      }
      rest(2)
      closeTip()
      if k == 0 { shot(tag + "-safari") }
      if journalise { say("\(tag), Safari : \(journal(safari).suffix(700))") }
      XCTAssertTrue(reach(safari, w.settings, button(safari, w.install)), "\(tag) : les réglages ne s'ouvrent pas")
      XCTAssertTrue(reach(safari, w.install, text(safari, w.steps)), "\(tag) : la page des étapes ne s'ouvre pas")
      rest(1)
      if k == 0 {
        shot(tag + "-etapes")
        for p in w.phone.prefix(2) { XCTAssertTrue(text(safari, p).exists, "\(tag) : la page ne dit pas « \(p) »") }
      }
      let (add, why) = steps(w.phone, tag)
      if let add { say("\(tag) : le téléphone emploie bien les mots de la page, \(w.phone.joined(separator: ", "))"); return add }
      tree(safari, "arret-\(tag)-\(k)")
      shot("\(tag)-arret-\(k)")
      if k == 2 { XCTFail("\(tag) : \(why)"); return nil }
      say("\(tag) : \(why). Safari est rouvert")
      safari.terminate()
      rest(3)
      open(query)
    }
    return nil
  }

  // MARK: essais

  /// Où en est la cité, avec « ?journal ». `geste` : ce que le doigt doit faire maintenant, un point à toucher ou deux à relier.
  struct Partie { let mission: Int; let etape: String; let valeur, saison, hab, ble, bats: Int; let geste: [CGPoint] }
  func marque(_ app: XCUIApplication) -> XCUIElement {
    app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ OR label BEGINSWITH %@", "cite|", "ecran|")).firstMatch
  }
  func lis(_ app: XCUIApplication) -> Partie? {
    guard let s = try? marque(app).snapshot() else { return nil }
    let f = (s.label.components(separatedBy: ";").first ?? "").components(separatedBy: "|")
    guard f.count >= 12, f[0] == "cite" else { return nil }
    let c = f[11].components(separatedBy: ",").compactMap(Double.init), e = { (k: Int) in Int(Double(f[k]) ?? 0) }
    let points = stride(from: 0, to: c.count - 1, by: 2).map { CGPoint(x: s.frame.minX + c[$0], y: s.frame.minY + c[$0 + 1]) }
    return Partie(mission: e(1), etape: f[2], valeur: e(3), saison: e(4), hab: e(5), ble: e(6), bats: e(7), geste: points)
  }
  /// La même ligne, telle quelle.
  func etat(_ app: XCUIApplication) -> String { (try? marque(app).snapshot())?.label ?? "écran illisible" }
  func journal(_ app: XCUIApplication) -> String {
    let e = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "journal |")).firstMatch
    return (try? e.snapshot())?.label ?? ""
  }
  func point(_ app: XCUIApplication, _ p: CGPoint) -> XCUICoordinate {
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: p.x - app.frame.minX, dy: p.y - app.frame.minY))
  }
  /// Un doigt qui se pose, glisse et se lève.
  func glisse(_ app: XCUIApplication, _ a: CGPoint, _ b: CGPoint, _ v: XCUIGestureVelocity = .default) {
    point(app, a).press(forDuration: 0.06, thenDragTo: point(app, b), withVelocity: v, thenHoldForDuration: 0.1)
  }
  /// De l'accueil à la cité : « Jouer », ou « Continuer » s'il y a déjà une partie.
  @discardableResult func entre(_ app: XCUIApplication, _ w: Words) -> Bool {
    for _ in 0..<4 {
      if button(app, w.build).exists { return true }
      let nom = button(app, w.play).exists ? w.play : w.more
      touch(app, button(app, nom), 20, nom: nom)
      if button(app, w.build).waitForExistence(timeout: 40) { return true }
    }
    return button(app, w.build).exists
  }
  /// De la cité à l'accueil.
  func chezSoi(_ app: XCUIApplication, _ w: Words) -> Bool {
    for _ in 0..<4 where !button(app, w.settings).exists {
      touch(app, button(app, w.world), 10, nom: w.world)
      _ = button(app, w.settings).waitForExistence(timeout: 25)
    }
    return button(app, w.settings).exists
  }
  /// Attend que les réglages annoncent la copie hors ligne : une machine lente met bien plus de vingt secondes à la ranger.
  func copieFaite(_ app: XCUIApplication, _ w: Words) -> Bool {
    let mot = w.play == "Play" ? "Ready to play offline" : "Prêt à jouer sans réseau"
    guard chezSoi(app, w) else { return false }
    for _ in 0..<14 {
      touch(app, button(app, w.settings), 10, nom: w.settings)
      rest(2)
      let la = text(app, mot).exists
      app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.15)).tap()
      rest(1)
      if la { return true }
      rest(12)
    }
    return false
  }
  /// Bâtir, choisir, poser là où le jeu le propose.
  func pose(_ app: XCUIApplication, _ w: Words, _ quoi: String) {
    touch(app, button(app, w.build), 10, nom: w.build)
    rest(1.2)
    let lot = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", quoi)).firstMatch
    touch(app, lot, 10)
    rest(1.6)
  }

  /// Douze touchers de suite dans l'application installée, réglages ouverts puis fermés : aucun ne doit se perdre.
  func insiste() {
    let ouverts = { self.etat(self.web).contains(";English@") }
    let ferme = { self.web.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.15)).tap() }
    var recus = 0
    for k in 0..<12 {
      let avant = ouverts()
      if avant { ferme() } else { touch(web, button(web, "Réglages"), nom: "Réglages") }
      if within(5, { ouverts() != avant }) { recus += 1 } else { say("toucher \(k) perdu : \(journal(web).suffix(260))") }
    }
    say("\(recus) touchers reçus sur 12")
    XCTAssertEqual(recus, 12, "l'application installée perd des touchers")
    if ouverts() { ferme(); rest(1) }
  }

  func testInstall() throws {
    continueAfterFailure = true
    let quoi = ProcessInfo.processInfo.environment["JOURNAL"] ?? ""
    let q = journalise ? "?journal" + (quoi.contains("calme") ? "&" + quoi : "") : ""
    open(q)
    guard let add = follow(en, "en", q) else { return }
    add.tap()
    rest(4)
    let icon = home.icons[title]
    if !icon.waitForExistence(timeout: 6) { XCUIDevice.shared.press(.home); rest(2); home.swipeLeft(); rest(1) }
    guard icon.waitForExistence(timeout: 8) else { shot("sans-icone"); XCTFail("pas d'icône sur l'écran d'accueil"); return }
    shot("icone")
    icon.tap()
    XCTAssertTrue(button(web, en.settings).waitForExistence(timeout: 420), "la version installée ne démarre pas") // la machine sans puce graphique a déjà mis cinq minutes à ouvrir la toute première application
    rest(4)
    shot("installe")
    say("ouvert depuis son icône, page \(web.webViews.firstMatch.frame), écran \(web.frame)")
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
    XCTAssertTrue(entre(web, en), "la cité ne s'ouvre pas")
    rest(6)
    shot("cite")
    XCTAssertTrue(fillsScreen(), "la cité s'arrête avant le bas de l'écran")
    pose(web, en, en.field)
    shot("champ-tenu")
    touch(web, button(web, en.place), 10, nom: en.place)
    rest(3)
    shot("champ-pose")
    if journalise {
      say("installé : \(etat(web).prefix(120)) ; \(journal(web).suffix(500))")
      XCTAssertEqual(lis(web)?.bats, 2, "le champ ne se pose pas")
    }
    XCTAssertTrue(chezSoi(web, en), "la cité ne se quitte pas")
    rest(3)
    XCTAssertTrue(reach(web, "Settings", button(web, "Français")), "les réglages ne s'ouvrent pas")
    XCTAssertFalse(button(web, en.install).exists, "la version installée propose encore de s'installer")
    touch(web, button(web, "Français"), nom: "Français")
    XCTAssertTrue(text(web, "Réglages").waitForExistence(timeout: 20), "la langue ne change pas")
    rest(1)
    shot("reglages")
    if journalise { insiste() }
    rest(20) // le temps que la copie hors ligne soit complète

    // fermer, rouvrir
    web.terminate()
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Réglages").waitForExistence(timeout: 120), "le réglage n'est pas retrouvé")
    XCTAssertTrue(button(web, fr.more).exists, "la cité n'est pas retrouvée")
    rest(3)
    entre(web, fr)
    rest(4)
    shot("retour")
    if journalise { XCTAssertEqual(lis(web)?.bats, 2, "le champ posé a disparu") }
    say("fermé puis rouvert : la cité est comme on l'a laissée")
  }

  /// Le script coupe d'abord l'accès au site : tout doit venir de la copie gardée par le téléphone.
  func testOffline() throws {
    continueAfterFailure = true
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Réglages").waitForExistence(timeout: 120), "le jeu ne s'ouvre pas sans réseau")
    rest(4)
    shot("sans-reseau")
    XCTAssertTrue(entre(web, fr), "sans réseau, la cité ne s'ouvre pas")
    rest(8)
    XCTAssertTrue(fillsScreen(), "sans réseau, la cité ne s'affiche pas")
    shot("sans-reseau-cite")
    say("sans réseau, le jeu s'ouvre et se joue")
  }

  /// Relève le journal du démarrage dans Safari, deux ouvertures de suite.
  func testDemarrage() throws {
    continueAfterFailure = true
    journalise = true
    for passe in 1...2 {
      open("?journal")
      let debut = Date()
      var dernier = "", joue = false
      while Date().timeIntervalSince(debut) < (passe == 1 ? 300 : 200), !joue {
        rest(5)
        let s = journal(safari)
        if s == dernier || s.isEmpty { continue }
        dernier = s
        say("ouverture \(passe), \(Int(Date().timeIntervalSince(debut))) s : \(dernier.suffix(700))")
        joue = dernier.contains("une image en")
      }
      closeTip()
      shot("demarrage-\(passe)")
      XCTAssertTrue(joue, "ouverture \(passe) : le jeu ne démarre pas dans Safari")
      XCTAssertTrue(entre(safari, en), "ouverture \(passe) : la cité ne s'ouvre pas")
      rest(12)
      shot("cite-\(passe)")
      say("ouverture \(passe), dans la cité : \(etat(safari).prefix(120)) ; \(journal(safari).suffix(330))")
      safari.terminate()
      rest(4)
    }
  }

  /// La première mission entière dans Safari, avec un vrai doigt : poser un champ, appeler les villageois, toucher la terre noire, moissonner, creuser un canal.
  /// Le doigt fait exactement le geste que la main du jeu montre.
  func testMission() throws {
    continueAfterFailure = true
    let quoi = ProcessInfo.processInfo.environment["JOURNAL"] ?? ""
    journalise = true // la page dit où sont ses boutons : iOS 26.5 place ceux d'une feuille cent points trop haut
    open("?journal" + (quoi.contains("calme") ? "&" + quoi : ""))
    XCTAssertTrue(within(300) { self.button(self.safari, self.en.play).exists }, "le jeu ne démarre pas dans Safari : \(journal(safari).suffix(500))")
    rest(3)
    closeTip()
    XCTAssertTrue(entre(safari, en), "la cité ne s'ouvre pas")
    rest(4)
    say("journal : \(journal(safari).suffix(600))")
    let debut = Date()
    var gestes = 0, vus = Set<String>()
    while Date().timeIntervalSince(debut) < 1800 {
      guard let p = lis(safari) else { rest(0.5); continue }
      if p.mission > 0 { break }
      if vus.insert(p.etape).inserted { shot(p.etape); say("\(Int(Date().timeIntervalSince(debut))) s, \(p.etape), blé \(p.ble)") }
      // une découverte s'est ouverte
      let suite = button(safari, en.more)
      if suite.exists { rest(0.6); shot("decouverte"); touch(safari, suite, 6, nom: en.more); rest(1); continue }
      if button(safari, en.place).exists || button(safari, en.done).exists {
        if p.geste.count == 2 { glisse(safari, p.geste[0], p.geste[1], .slow); gestes += 1; rest(0.6) }
        if p.etape == "canal" { shot("canal-creuse") }
        let fini = button(safari, en.done).exists ? en.done : en.place
        touch(safari, button(safari, fini), 6, nom: fini)
        rest(2)
        continue
      }
      if p.geste.count == 2 { glisse(safari, p.geste[0], p.geste[1]); gestes += 1; continue }
      if let g = p.geste.first { point(safari, g).tap(); gestes += 1; rest(0.5); continue }
      if p.etape == "champ" || p.etape == "haut" { if p.valeur == 0 { pose(safari, en, en.field) } else { rest(1) }; continue }
      if p.etape == "canal" { pose(safari, en, en.canal); continue }
      rest(0.8)
    }
    let p = lis(safari)
    say("première mission en \(Int(Date().timeIntervalSince(debut))) s, \(gestes) gestes ; \(etat(safari).prefix(160))")
    rest(2)
    shot("mission")
    XCTAssertTrue((p?.mission ?? 0) > 0, "la première mission ne se termine pas dans Safari")
    XCTAssertTrue(button(safari, en.more).waitForExistence(timeout: 20), "la mission finie ne s'annonce pas")
    say("journal : \(journal(safari).suffix(400))")
  }

  /// L'ancien jeu ouvert dans deux onglets de Safari : il continue de vivre, et son bouton amène le nouveau.
  func testMiseAJour() throws {
    continueAfterFailure = true
    open("")
    rest(60) // le temps que l'ancienne version garde sa copie
    shot("ancienne")
    safari.open(URL(string: page.replacingOccurrences(of: "MindTravel/", with: "bascule"))!)
    rest(5)
    safari.open(URL(string: page + "?journal")!)
    // deux onglets ouverts : l'ancien jeu garde la main et propose le nouveau. Son bouton s'appelait « Update » jusqu'à la version 5
    let debut = Date()
    let bouton = { ["Update", "Load it"].map { self.button(self.safari, $0) }.first { $0.exists } }
    let neuf = { self.text(self.safari, "Ancient Egypt").exists } // le jeu d'avant avait aussi un bouton « Play »
    let propose = within(120) { bouton() != nil || neuf() }
    XCTAssertTrue(propose, "l'ancien jeu ne propose pas le nouveau")
    say("nouveau jeu proposé ou venu au bout de \(Int(Date().timeIntervalSince(debut))) s")
    rest(8)
    shot("propose")
    if let b = bouton() { say("touché : \(touch(safari, b))") }
    let venu = within(150) { neuf() }
    say("nouveau jeu \(venu), \(Int(Date().timeIntervalSince(debut))) s")
    XCTAssertTrue(venu, "l'ancien jeu reste affiché")
    rest(20)
    shot("nouvelle")
    say("journal : \(journal(safari).suffix(500))")
  }

  /// Une icône posée avec l'ancien jeu, comme sur le téléphone d'un joueur de la première heure : que montre-t-elle quand le nouveau est en ligne ?
  func testIcone() throws {
    continueAfterFailure = true
    open("")
    rest(50)
    closeTip()
    shot("ancien-safari")
    let (add, why) = steps(en.phone, "icone")
    guard let add else { tree(safari, "icone"); XCTFail(why); return }
    add.tap()
    rest(6)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    rest(70) // l'application garde sa propre copie, à part de celle de Safari
    shot("ancien-installe")
    say("installé : nouveau jeu \(text(web, "Ancient Egypt").exists)")
    web.terminate()
    safari.open(URL(string: page.replacingOccurrences(of: "MindTravel/", with: "bascule"))!)
    rest(6)
    var venu = 0, pannes = 0
    for passe in 1...3 where venu == 0 {
      guard openIcon() else { XCTFail("l'icône ne se laisse pas toucher"); return }
      let debut = Date()
      for k in 0..<12 {
        rest(5)
        let panne = text(web, "could not start").exists
        let neuf = !panne && text(web, "Ancient Egypt").exists, t = Int(Date().timeIntervalSince(debut))
        say("ouverture \(passe), \(t) s : nouveau \(neuf), panne \(panne), bouton de mise à jour \(button(web, "Load it").exists)")
        if panne { pannes += 1 }
        if k == 0 || k == 5 || k == 11 || neuf || panne { shot("ouverture-\(passe)-\(t)s") }
        if neuf { venu = passe; break }
      }
      if venu == 0 { web.terminate(); rest(4) }
    }
    say("le nouveau jeu vient à l'ouverture \(venu)")
    XCTAssertTrue(venu > 0, "l'icône ouvre toujours l'ancien jeu")
    XCTAssertEqual(pannes, 0, "l'échange des versions affiche une panne")
    guard venu > 0 else { return }
    rest(4)
    XCTAssertTrue(entre(web, en), "la cité ne s'ouvre pas")
    rest(6)
    shot("jeu")
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
    XCTAssertTrue(copieFaite(web, en), "la copie hors ligne ne se fait pas")
    web.terminate()
    safari.open(URL(string: page.replacingOccurrences(of: "MindTravel/", with: "coupe"))!)
    rest(5)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(within(200) { self.button(self.web, "Settings").exists }, "sans réseau, le jeu ne se rouvre pas")
    rest(6)
    shot("sans-reseau")
    say("sans réseau, l'icône ouvre le jeu")
  }

  /// Quelle icône le téléphone pose-t-il ? Celle du site publié, puis celle de la machine ; à la fin, avec tout le temps de la chercher.
  func testDessin() throws {
    continueAfterFailure = true
    let cas: [(String, Double)] = [("https://mobennaceur.github.io/MindTravel/", 1), (page, 1), (page, 15)]
    for (k, c) in cas.enumerated() {
      safari.launch()
      safari.open(URL(string: c.0)!)
      let la = within(240) { self.button(self.safari, self.en.settings).exists || self.button(self.safari, self.fr.settings).exists }
      rest(15)
      closeTip()
      let (add, why) = steps(en.phone, "cas\(k)")
      guard let add else { say("cas \(k), page \(la) : \(why)"); tree(safari, "cas\(k)"); shot("cas\(k)-arret"); safari.terminate(); continue }
      rest(c.1)
      shot("cas\(k)-dessin")
      add.tap()
      rest(6)
      shot("cas\(k)-ecran")
      say("cas \(k) : \(c.0), \(Int(c.1)) s laissées")
      safari.terminate()
      rest(2)
    }
    // l'icône définitive remplace parfois une lettre posée en attendant
    rest(20)
    XCUIDevice.shared.press(.home)
    rest(2)
    shot("ecran-final")
  }

  /// La page publiée, sur un téléphone en français, sans journal : la poser, l'ouvrir par son icône, jouer, quitter, fermer, rouvrir. Les images servent de preuve.
  func testPublic() throws {
    continueAfterFailure = false
    journalise = false // la page publiée s'ouvre depuis son icône sans journal : les boutons se cherchent par iOS
    // dans Safari, le jeu dessine peu : la machine d'essai s'étouffe sinon. L'application posée, elle, s'ouvre comme chez un joueur
    let publiee = "https://mobennaceur.github.io/MindTravel/?calme=net", vieux = ProcessInfo.processInfo.operatingSystemVersion.majorVersion < 27
    let la = { self.within(120) { self.button(self.safari, self.fr.settings).exists } }
    safari.launch()
    safari.open(URL(string: publiee)!)
    if !la() {
      // où s'est-elle arrêtée : l'image, les boutons de Safari, puis la même page avec son journal
      shot("arret-safari")
      tree(safari, "arret-safari")
      safari.terminate()
      rest(5)
      safari.launch()
      safari.open(URL(string: publiee + "&journal")!)
      let deux = la()
      say("la page publiée ne s'est pas ouverte du premier coup, puis \(deux) ; \(journal(safari))")
      shot("arret-journal")
      safari.open(URL(string: publiee)!)
      XCTAssertTrue(la(), "la page publiée ne s'ouvre pas")
    }
    rest(6)
    closeTip()
    shot("safari")
    let (add, why) = steps(fr.phone, "pose")
    guard let add else { tree(safari, "pose"); XCTFail(why); return }
    add.tap()
    rest(6)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    // la première ouverture prend plus de temps sur ces machines : une image toutes les cinquante secondes dit où elle en est
    let t0 = Date()
    var prete = false
    for k in 1...6 where !prete {
      prete = within(50) { self.button(self.web, self.fr.settings).exists }
      if !prete { shot("app-attente-\(k)") }
    }
    say("application posée, prête \(prete) en \(Int(Date().timeIntervalSince(t0))) s")
    if !prete { tree(web, "app") }
    XCTAssertTrue(prete, "la version installée ne démarre pas")
    rest(4)
    shot("accueil")
    XCTAssertTrue(entre(web, fr), "la cité ne s'ouvre pas")
    rest(5)
    shot("cite")
    pose(web, fr, fr.field)
    shot("champ-tenu")
    touch(web, button(web, fr.place), 10)
    rest(3)
    shot("champ-pose")
    // iOS 27 n'a pas de puce graphique ici : quelques secondes de jeu, sinon la machine se perd
    if vieux { rest(14); shot("crue") }
    XCTAssertTrue(chezSoi(web, fr), "la cité ne se quitte pas")
    rest(6)
    web.terminate()
    XCUIDevice.shared.press(.home)
    rest(3)
    shot("icone")
    XCTAssertTrue(openIcon(), "l'icône ne se laisse plus toucher")
    XCTAssertTrue(button(web, fr.settings).waitForExistence(timeout: 120), "le jeu ne se rouvre pas")
    XCTAssertTrue(button(web, fr.more).exists, "la cité n'est pas retrouvée")
    rest(4)
    shot("rouvert")
    say("page publiée : posée, jouée, quittée, fermée, rouverte")
  }

  func testWords() throws { open("?mots"); _ = follow(fr, "fr", "?mots") }
}
