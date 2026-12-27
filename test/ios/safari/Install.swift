import XCTest

/// Ce que fait une personne : elle ouvre la page dans Safari, joue, suit les étapes que la page affiche pour l'installer, ouvre le jeu depuis
/// son icône, court avec le pouce, change un réglage, ferme le jeu et le retrouve. Le même téléphone est ensuite privé de réseau, puis passé en français.
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let page = ProcessInfo.processInfo.environment["PAGE"] ?? "https://mobennaceur.github.io/MindTravel/"
  let title = "Mind Travel"
  /// L'application s'ouvre avec son journal, et l'essai le recopie.
  let journalise = !(ProcessInfo.processInfo.environment["JOURNAL"] ?? "").isEmpty

  /// Les mots de la page, puis ceux des menus du téléphone, dans une langue.
  struct Words { let pause, leave, settings, install, steps, tap: String; let phone: [String] }
  let en = Words(pause: "Pause", leave: "Leave", settings: "Settings", install: "Install", steps: "In Safari", tap: "Tap to play", phone: ["Share", "Add to Home Screen", "Add"])
  let fr = Words(pause: "Pause", leave: "Quitter", settings: "Réglages", install: "Installer", steps: "Dans Safari", tap: "Touche pour jouer", phone: ["Partager", "Sur l’écran d’accueil", "Ajouter"])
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
      _ = within(180) { self.button(self.safari, w.settings).exists || self.button(self.safari, w.pause).exists }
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

  /// Où en est la partie, avec « ?journal ».
  struct Partie { let etat: String; let x, z, charge, vie, part: Double; let ternes: Int; let w, h: Double }
  func marque(_ app: XCUIApplication) -> XCUIElement {
    app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ OR label BEGINSWITH %@", "partie|", "ecran|")).firstMatch
  }
  func lis(_ app: XCUIApplication) -> Partie? {
    guard let s = try? marque(app).snapshot() else { return nil }
    let f = (s.label.components(separatedBy: ";").first ?? "").components(separatedBy: "|")
    guard f.count >= 11 else { return nil }
    return Partie(etat: f[1], x: Double(f[2]) ?? 0, z: Double(f[3]) ?? 0, charge: Double(f[4]) ?? 0, vie: Double(f[5]) ?? 0, part: Double(f[6]) ?? 0, ternes: Int(f[7]) ?? 0, w: Double(f[9]) ?? 402, h: Double(f[10]) ?? 874)
  }
  /// La même ligne, telle quelle : écran ou partie, et si elle est en pause.
  func etat(_ app: XCUIApplication) -> String { (try? marque(app).snapshot())?.label ?? "écran illisible" }
  func journal(_ app: XCUIApplication) -> String {
    let e = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "journal |")).firstMatch
    return (try? e.snapshot())?.label ?? ""
  }
  /// Le pouce se pose, tire dans une direction et tient.
  func pouce(_ app: XCUIApplication, _ dx: Double, _ dy: Double, _ tient: Double) {
    let a = app.coordinate(withNormalizedOffset: CGVector(dx: 0.45, dy: 0.66))
    a.press(forDuration: 0.05, thenDragTo: a.withOffset(CGVector(dx: dx * 62, dy: dy * 62)), withVelocity: .fast, thenHoldForDuration: tient)
  }
  /// « Touche pour jouer » : le niveau qui s'ouvre tout seul attend un premier toucher, n'importe où.
  func entre(_ app: XCUIApplication) {
    for _ in 0..<3 {
      guard let w = [en, fr].first(where: { button(app, $0.tap).exists }) else { return }
      app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      let parti = within(8) { !self.button(app, w.tap).exists }
      if journalise { rest(1); say("« \(w.tap) » touché, parti \(parti) : \(journal(app).suffix(200))") }
      if parti { return }
    }
  }
  /// De la première partie, qui s'ouvre toute seule, à l'accueil : pause, puis quitter.
  func chezSoi(_ app: XCUIApplication, _ w: Words) -> Bool {
    guard within(180, { self.button(app, w.settings).exists || self.button(app, w.pause).exists }) else { return false }
    entre(app)
    for _ in 0..<6 where !button(app, w.settings).exists {
      touch(app, button(app, w.pause), 10, nom: w.pause)
      if button(app, w.leave).waitForExistence(timeout: 12) { touch(app, button(app, w.leave), 10, nom: w.leave) }
      _ = button(app, w.settings).waitForExistence(timeout: 25)
    }
    return button(app, w.settings).exists
  }

  /// Douze touchers de suite dans l'application installée, réglages ouverts puis fermés : aucun ne doit se perdre. Puis la carte.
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
    touch(web, button(web, "Voyage"), nom: "Voyage")
    rest(5)
    shot("carte")
    touch(web, button(web, "Retour"), nom: "Retour")
    rest(4)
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
    XCTAssertTrue(button(web, "Pause").waitForExistence(timeout: 150), "la version installée ne démarre pas")
    rest(3)
    shot("touche-pour-jouer")
    entre(web)
    rest(8)
    shot("installe")
    say("ouvert depuis son icône, page \(web.webViews.firstMatch.frame), écran \(web.frame)")
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
    if journalise { say("installé, avant le premier toucher : \(journal(web).suffix(700)) ; \(lis(web).map { "\($0)" } ?? "?")") }
    pouce(web, 0, -1, 2)
    rest(1)
    shot("jeu")
    if journalise { say("installé, après : \(journal(web).suffix(700)) ; \(lis(web).map { "\($0)" } ?? "?")") }
    XCTAssertTrue(chezSoi(web, en), "la partie ne se quitte pas")
    rest(6)
    shot("accueil")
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
    rest(5)
    shot("retour")
    say("fermé puis rouvert : le jeu est comme on l'a laissé")
  }

  /// Le script coupe d'abord l'accès au site : tout doit venir de la copie gardée par le téléphone.
  func testOffline() throws {
    continueAfterFailure = true
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Réglages").waitForExistence(timeout: 120), "le jeu ne s'ouvre pas sans réseau")
    rest(4)
    shot("sans-reseau")
    touch(web, text(web, "Jouer"), 10)
    XCTAssertTrue(button(web, "Pause").waitForExistence(timeout: 60), "sans réseau, la partie ne s'ouvre pas")
    rest(10)
    XCTAssertTrue(fillsScreen(), "sans réseau, le niveau ne s'affiche pas")
    shot("sans-reseau-partie")
    say("sans réseau, le jeu s'ouvre et se joue")
  }

  /// Relève le journal du démarrage dans Safari, deux ouvertures de suite.
  func testDemarrage() throws {
    continueAfterFailure = true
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
        joue = dernier.contains("images en")
      }
      closeTip()
      shot("demarrage-\(passe)")
      entre(safari)
      rest(4)
      XCTAssertTrue(joue, "ouverture \(passe) : le jeu ne démarre pas dans Safari")
      if let a = lis(safari), a.etat != "fini" {
        pouce(safari, 0, -1, 2)
        rest(1)
        if let b = lis(safari) { say("le pouce tire vers le haut : z passe de \(a.z) à \(b.z)"); XCTAssertTrue(b.z < a.z - 0.5 || a.etat == "arrive", "le pouce ne dirige pas") }
        shot("pouce-\(passe)")
      }
      say("ouverture \(passe), en jeu : \(journal(safari).suffix(330))")
      safari.terminate()
      rest(4)
    }
  }

  /// Le premier niveau entier dans Safari, avec de vrais pouces : on court jusqu'à la stèle, on choisit un don, on touche le grand coup.
  func testNiveau() throws {
    continueAfterFailure = true
    open("?journal")
    XCTAssertTrue(within(300) { self.lis(self.safari) != nil }, "le jeu ne démarre pas dans Safari : \(journal(safari).suffix(500))")
    rest(3)
    closeTip()
    entre(safari)
    rest(4)
    say("journal : \(journal(safari).suffix(600))")
    // le chemin du quai : tout droit, le passage étroit, puis la stèle
    let route: [(Double, Double)] = [(6.5, 24), (5.5, 18), (7, 14), (7.5, 11), (7.3, 8.6)]
    let debut = Date()
    var gestes = 0, dons = 0, coups = 0, vus = Set<String>(), cote = 1.0
    while Date().timeIntervalSince(debut) < 900 {
      guard let p = lis(safari) else { rest(0.5); continue }
      if vus.insert(p.etat).inserted { shot(p.etat) }
      if p.etat == "fini" || p.etat == "perd" { break }
      if p.etat == "don" {
        rest(0.8)
        dons += 1
        safari.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.47)).tap()
        rest(0.8)
        continue
      }
      if p.etat != "joue" { rest(0.5); continue }
      if p.charge >= 1 {
        coups += 1
        touch(safari, safari.webViews.buttons.matching(NSPredicate(format: "label == %@", "Colour Quake")).firstMatch, 3)
        rest(0.4)
      }
      let k = route.firstIndex { p.z > $0.1 + 0.8 } ?? route.count - 1
      var dx = route[k].0 - p.x, dz = route[k].1 - p.z
      let d = max(0.01, hypot(dx, dz))
      if d < 1.2 { cote = -cote; dx = cote; dz = 0.2 } else { dx /= d; dz /= d }
      pouce(safari, dx, dz, d < 1.2 ? 0.5 : min(1.4, d / 5))
      gestes += 1
      if gestes == 6 { shot("course") }
    }
    let p = lis(safari)
    say("niveau joué en \(Int(Date().timeIntervalSince(debut))) s : \(gestes) coups de pouce, \(dons) dons, \(coups) grands coups, état \(p?.etat ?? "?"), mosaïque \(p?.part ?? 0) %")
    XCTAssertTrue(within(60) { self.text(self.safari, "Continue").exists }, "le niveau ne se gagne pas dans Safari")
    rest(3)
    shot("victoire")
    touch(safari, text(safari, "Continue"))
    XCTAssertTrue(within(40) { self.text(self.safari, "Journey").exists }, "la carte ne s'ouvre pas")
    rest(3)
    shot("carte")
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
    let debut = Date(), b = button(safari, "Load it")
    let propose = within(120) { b.exists || self.lis(self.safari) != nil }
    XCTAssertTrue(propose, "l'ancien jeu ne propose pas le nouveau")
    say("nouveau jeu proposé ou venu au bout de \(Int(Date().timeIntervalSince(debut))) s")
    rest(8)
    shot("propose")
    if b.exists { say("touché : \(touch(safari, b))") }
    let venu = within(150) { self.lis(self.safari) != nil }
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
    say("installé : nouveau jeu \(button(web, "Pause").exists)")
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
        let neuf = !panne && button(web, "Pause").exists, t = Int(Date().timeIntervalSince(debut))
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
    entre(web)
    rest(6)
    pouce(web, 0, -1, 2)
    rest(1)
    shot("jeu")
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
    rest(20) // le temps que la copie hors ligne soit complète
    web.terminate()
    safari.open(URL(string: page.replacingOccurrences(of: "MindTravel/", with: "coupe"))!)
    rest(5)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(within(200) { self.button(self.web, "Settings").exists || self.button(self.web, "Pause").exists }, "sans réseau, le jeu ne se rouvre pas")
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
      let la = within(240) { self.button(self.safari, self.en.settings).exists || self.button(self.safari, self.fr.settings).exists || self.button(self.safari, self.en.pause).exists }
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
    let publiee = "https://mobennaceur.github.io/MindTravel/"
    let la = { self.within(120) { self.button(self.safari, self.fr.tap).exists || self.button(self.safari, self.fr.settings).exists } }
    safari.launch()
    safari.open(URL(string: publiee)!)
    if !la() {
      // où s'est-elle arrêtée : l'image, les boutons de Safari, puis la même page avec son journal
      shot("arret-safari")
      tree(safari, "arret-safari")
      safari.terminate()
      rest(5)
      safari.launch()
      safari.open(URL(string: publiee + "?journal")!)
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
    XCTAssertTrue(button(web, fr.tap).waitForExistence(timeout: 150), "la version installée ne démarre pas")
    rest(4)
    shot("touche-pour-jouer")
    entre(web)
    rest(3)
    pouce(web, 0, -1, 1.6)
    shot("jeu")
    for (k, d) in [(0.3, -1.0), (-0.5, -0.8), (0.8, -0.4), (0.2, -1.0)].enumerated() { pouce(web, d.0, d.1, 1.4); if k > 1 { shot("jeu-\(k)") } }
    touch(web, button(web, fr.pause))
    XCTAssertTrue(button(web, fr.leave).waitForExistence(timeout: 12), "la pause ne s'ouvre pas")
    rest(1)
    shot("pause")
    // la place de « Quitter » relevée par la page elle-même dans testInstall, sur ce même téléphone : celle qu'annonce iOS est fausse
    web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 527.0 / 874)).tap()
    XCTAssertTrue(button(web, fr.settings).waitForExistence(timeout: 25), "la partie ne se quitte pas")
    rest(5)
    shot("accueil")
    web.terminate()
    XCUIDevice.shared.press(.home)
    rest(3)
    shot("icone")
    XCTAssertTrue(openIcon(), "l'icône ne se laisse plus toucher")
    XCTAssertTrue(button(web, fr.settings).waitForExistence(timeout: 120), "le jeu ne se rouvre pas")
    rest(4)
    shot("rouvert")
    say("page publiée : posée, jouée, quittée, fermée, rouverte")
  }

  func testWords() throws { open("?mots"); _ = follow(fr, "fr", "?mots") }
}
