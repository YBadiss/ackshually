import Foundation

extension Double {
    /// US dollars in the given locale ("$5.01", "5,01 $US"): the server's spend and caps are in USD. Views pass
    /// `@Environment(\.locale)`.
    func dollars(_ locale: Locale) -> String { formatted(.currency(code: "USD").locale(locale)) }
}
