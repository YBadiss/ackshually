import SwiftUI
import AckshuallyCore

/// The `CapEditor` for one `AdminEdit`, filled from the current usage.
struct AdminEditor: View {
    var edit: AdminEdit
    var usage: AdminUsage?
    var actions: AdminActions
    @Environment(\.locale) private var locale

    var body: some View {
        if let usage {
            editor(usage)
        } else {
            ProgressView()
        }
    }

    @ViewBuilder private func editor(_ usage: AdminUsage) -> some View {
        switch edit {
        case .total:
            CapEditor(title: String(localized: "Total Daily Cap"),
                      footer: String(localized: "Everyone together. Past it, every request gets today's limit message.",
                                     comment: "Settings › Admin: what the total cap does"),
                      capUSD: usage.total.usd, isOverride: usage.total.override, defaultUSD: usage.total.envUSD,
                      maxUSD: usage.maxCapUSD) { await actions.setTotalCap($1) }
        case .defaultCap:
            CapEditor(title: String(localized: "Default Daily Cap"),
                      footer: String(localized: "Each device without its own cap.", comment: "Settings › Admin: what the default cap does"),
                      capUSD: usage.defaultCap.usd, isOverride: usage.defaultCap.override, defaultUSD: usage.defaultCap.envUSD,
                      maxUSD: usage.maxCapUSD) { await actions.setDefaultCap($1) }
        case .subject(let id):
            if let subject = usage.subjects.first(where: { $0.subject == id }) {
                let fallback = subject.subject.hasPrefix("dev:") ? usage.devCapUSD : usage.defaultCap.usd
                CapEditor(title: subject.label ?? subject.subject,
                          footer: String(localized: "Today: \(subject.today.usd.dollars(locale)) in \(subject.today.requests) requests",
                                         comment: "Settings › Admin: a device's spend today and its request count"),
                          capUSD: subject.capUSD ?? fallback, isOverride: subject.capOverride, defaultUSD: fallback,
                          maxUSD: usage.maxCapUSD, label: subject.label ?? "") {
                    await actions.saveSubject(subject.subject, $0, $1)
                }
            }
        }
    }
}

#Preview("A device") {
    NavigationStack {
        AdminEditor(edit: .subject(Fixtures.adminFriend.subject), usage: Fixtures.adminUsage, actions: AdminActions())
    }
    .themed()
}
#Preview("Default cap, French") {
    NavigationStack {
        AdminEditor(edit: .defaultCap, usage: Fixtures.adminUsage, actions: AdminActions())
    }
    .themed()
    .previewInFrench()
}
