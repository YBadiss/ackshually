import SwiftUI
import AckshuallyCore

/// One person (or developer token, or the server's own work) in Settings › Admin: their label, email or id, today's spend
/// against its cap with a bar, and the last 7 days.
struct AdminSubjectRow: View {
    var subject: AdminUsage.Subject
    @Environment(\.theme) private var theme
    @Environment(\.locale) private var locale

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.s) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: theme.spacing.m) {
                    title.layoutPriority(1)
                    Spacer(minLength: theme.spacing.s)
                    today
                }
                VStack(alignment: .leading, spacing: theme.spacing.xs) {
                    title
                    today
                }
            }
            SpendBar(spent: subject.today.usd, cap: subject.capUSD)
            Text(detail)
                .font(theme.font.footnote)
                .foregroundStyle(theme.colors.secondaryLabel)
        }
        .padding(.vertical, theme.spacing.xs)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("adminSubject-\(subject.subject)")
    }

    private var title: some View {
        VStack(alignment: .leading, spacing: theme.spacing.xxs) {
            Text(subject.name)
                .font(theme.font.row)
                .foregroundStyle(theme.colors.label)
            if subject.label != nil {
                Text(subject.email ?? subject.subject)
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.secondaryLabel)
            }
        }
    }

    private var today: some View {
        Text(todayText)
            .font(theme.font.rowValue.monospacedDigit())
            .foregroundStyle(subject.capUSD.map { subject.today.usd >= $0 } == true ? theme.colors.destructive : theme.colors.secondaryLabel)
    }

    private var todayText: String {
        guard let cap = subject.capUSD else { return subject.today.usd.dollars(locale) }
        return String(localized: "\(subject.today.usd.dollars(locale)) of \(cap.dollars(locale))", comment: "Settings › Admin: today's spend of the daily cap")
    }

    private var detail: String {
        var parts = [String(localized: "7 days: \(subject.week.usd.dollars(locale))", comment: "Settings › Admin: spend over the last 7 days")]
        if subject.capOverride { parts.append(String(localized: "Own cap", comment: "Settings › Admin: the person has their own daily cap, not the default")) }
        if subject.revoked { parts.append(String(localized: "Revoked", comment: "Settings › Admin: this person can't get a session any more")) }
        return parts.joined(separator: " · ")
    }
}

#Preview("Rows") {
    List {
        AdminSubjectRow(subject: Fixtures.adminOwner)
        AdminSubjectRow(subject: Fixtures.adminFriend)
        AdminSubjectRow(subject: Fixtures.adminNew)
        AdminSubjectRow(subject: Fixtures.adminServer)
    }
    .themed()
}
#Preview("Rows, dark, AX5") {
    List {
        AdminSubjectRow(subject: Fixtures.adminOwner)
        AdminSubjectRow(subject: Fixtures.adminFriend)
    }
    .themed()
    .preferredColorScheme(.dark)
    .dynamicTypeSize(.accessibility5)
}
