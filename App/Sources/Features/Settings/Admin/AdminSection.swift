import SwiftUI
import AckshuallyCore

/// Settings › Admin (decision 2026-12-05-admin-usage-and-caps), for a session the server marks `admin`: today's total
/// against the total cap, the default per-device cap, then each device with today's spend against its cap and its last
/// 7 days. Each row pushes an `AdminEdit` (its `CapEditor`; the destination is `SettingsView`'s). Pull to refresh is
/// Settings' too.
struct AdminSection: View {
    var content: AdminContent
    var actions: AdminActions
    @Environment(\.theme) private var theme
    @Environment(\.locale) private var locale

    var body: some View {
        Section {
            if let usage = content.usage {
                totalRow(usage)
                defaultRow(usage)
            } else if content.isLoading {
                ProgressView().frame(maxWidth: .infinity)
            }
            if let error = content.error {
                Label(error, systemImage: "exclamationmark.triangle")
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.destructive)
                    .accessibilityIdentifier("adminError")
            }
        } header: {
            Text("Admin")
        } footer: {
            if let usage = content.usage {
                Text("UTC day \(usage.day). Developer tokens: \(usage.devCapUSD.dollars(locale)) a day each. Pull down to refresh.",
                     comment: "Settings › Admin: the day the spend is for, and the developer tokens' cap")
            }
        }
        .listRowBackground(theme.colors.card)

        if let usage = content.usage, !usage.subjects.isEmpty {
            Section("Devices") {
                ForEach(usage.subjects) { subject in
                    NavigationLink(value: AdminEdit.subject(subject.subject)) {
                        AdminSubjectRow(subject: subject)
                    }
                }
            }
            .listRowBackground(theme.colors.card)
        }
    }

    private func totalRow(_ usage: AdminUsage) -> some View {
        NavigationLink(value: AdminEdit.total) {
            VStack(alignment: .leading, spacing: theme.spacing.s) {
                LabeledContent("Today, Everyone") {
                    Text("\(usage.total.todayUSD.dollars(locale)) of \(usage.total.usd.dollars(locale))",
                         comment: "Settings › Admin: today's spend of the daily cap")
                        .monospacedDigit()
                }
                SpendBar(spent: usage.total.todayUSD, cap: usage.total.usd)
            }
            .accessibilityElement(children: .combine)
        }
        .accessibilityIdentifier("adminTotal")
    }

    private func defaultRow(_ usage: AdminUsage) -> some View {
        NavigationLink(value: AdminEdit.defaultCap) {
            LabeledContent("Default per Device", value: usage.defaultCap.usd.dollars(locale))
                .monospacedDigit()
        }
        .accessibilityIdentifier("adminDefaultCap")
    }
}

#Preview("Admin") {
    NavigationStack {
        Form { AdminSection(content: AdminContent(usage: Fixtures.adminUsage), actions: AdminActions()) }
    }
    .themed()
}
#Preview("Loading, then failed") {
    NavigationStack {
        Form {
            AdminSection(content: AdminContent(isLoading: true), actions: AdminActions())
            AdminSection(content: AdminContent(error: "Couldn't reach the server."), actions: AdminActions())
        }
    }
    .themed()
}
#Preview("Admin, dark, AX5") {
    NavigationStack {
        Form { AdminSection(content: AdminContent(usage: Fixtures.adminUsage), actions: AdminActions()) }
    }
    .themed()
    .preferredColorScheme(.dark)
    .dynamicTypeSize(.accessibility5)
}
