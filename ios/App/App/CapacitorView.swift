import Capacitor
import SwiftUI

/// Le jeu occupe tout l'écran : pas de barre d'état, et le premier geste depuis le bord du bas reste au jeu,
/// pour que le pouce posé sur le joystick ne quitte pas l'application par erreur.
final class GameViewController: CAPBridgeViewController {
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { [.bottom, .left] }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GameViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
