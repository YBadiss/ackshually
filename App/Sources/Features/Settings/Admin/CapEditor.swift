import SwiftUI

/// Edits one daily cap in Settings › Admin, pushed from its row: a device's (with its label) or the default / total
/// one. Save sends the label and the cap; Use Default sends the label and no cap (the device goes back to the default,
/// the default and total caps to the env file's values). Both close the page when the server took the change.
struct CapEditor: View {
    var title: String
    /// What the cap is for, under the field.
    var footer: String
    /// The current cap.
    var capUSD: Double
    /// The cap is its own (else Use Default is off).
    var isOverride: Bool
    /// What Use Default goes back to.
    var defaultUSD: Double
    var maxUSD: Double
    /// A device's label; nil: no label field (the default and total caps).
    var label: String?
    /// (label, cap or nil for the default) → saved.
    var onSave: (String, Double?) async -> Bool
    @State private var labelText: String
    @State private var cap: Double
    @State private var isSaving = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.theme) private var theme
    @Environment(\.locale) private var locale

    /// The fields are seeded once from the values (this page edits its own copy until Save).
    init(title: String, footer: String, capUSD: Double, isOverride: Bool, defaultUSD: Double, maxUSD: Double,
         label: String? = nil, onSave: @escaping (String, Double?) async -> Bool) {
        self.title = title
        self.footer = footer
        self.capUSD = capUSD
        self.isOverride = isOverride
        self.defaultUSD = defaultUSD
        self.maxUSD = maxUSD
        self.label = label
        self.onSave = onSave
        _labelText = State(initialValue: label ?? "")
        _cap = State(initialValue: capUSD)
    }

    private var isValid: Bool { cap >= 0 && cap <= maxUSD }

    var body: some View {
        Form {
            if label != nil {
                Section("Label") {
                    TextField("Label", text: $labelText, prompt: Text("e.g. Sam’s iPhone", comment: "Settings › Admin: an example label for a device"))
                        .textInputAutocapitalization(.words)
                        .accessibilityIdentifier("adminLabelField")
                }
                .listRowBackground(theme.colors.card)
            }
            Section {
                TextField("Daily Cap", value: $cap, format: .currency(code: "USD").locale(locale))
                    .keyboardType(.decimalPad)
                    .font(theme.font.field.monospacedDigit())
                    .accessibilityIdentifier("adminCapField")
                Button("Use Default (\(defaultUSD.dollars(locale)))") { save(cap: nil) }
                    .disabled(!isOverride || isSaving)
                    .accessibilityIdentifier("adminUseDefault")
            } header: {
                Text("Daily Cap")
            } footer: {
                if isValid {
                    Text(footer)
                } else {
                    Text("From \(0.0.dollars(locale)) to \(maxUSD.dollars(locale)).", comment: "Settings › Admin: the cap is out of range")
                        .foregroundStyle(theme.colors.destructive)
                }
            }
            .listRowBackground(theme.colors.card)
        }
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") { save(cap: cap) }
                    .disabled(!isValid || isSaving)
                    .accessibilityIdentifier("adminSave")
            }
        }
    }

    private func save(cap: Double?) {
        isSaving = true
        Task {
            let saved = await onSave(labelText, cap)
            isSaving = false
            if saved { dismiss() }
        }
    }
}

#Preview("A device") {
    NavigationStack {
        CapEditor(title: "Friend", footer: "Today: $0.42", capUSD: 2, isOverride: true, defaultUSD: 5, maxUSD: 100,
                  label: "Friend") { _, _ in true }
    }
    .themed()
}
#Preview("Total cap, dark, AX5") {
    NavigationStack {
        CapEditor(title: "Total Daily Cap", footer: "Everyone together.", capUSD: 20, isOverride: false, defaultUSD: 20,
                  maxUSD: 100) { _, _ in true }
    }
    .themed()
    .preferredColorScheme(.dark)
    .dynamicTypeSize(.accessibility5)
}
#Preview("French") {
    NavigationStack {
        CapEditor(title: "Friend", footer: "Today: $0.42", capUSD: 2, isOverride: true, defaultUSD: 5, maxUSD: 100,
                  label: "Friend") { _, _ in true }
    }
    .themed()
    .previewInFrench()
}
