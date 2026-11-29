import XCTest
import AckshuallyCore
@testable import Ackshually

/// Records each request and answers with a canned status and body (the engine's NDJSON for 200).
final class RouteStubProtocol: URLProtocol {
    nonisolated(unsafe) static var seen: [URLRequest] = []
    nonisolated(unsafe) static var status = 200

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        Self.seen.append(request)
        let ok = Self.status == 200
        let body = ok
            ? #"{"type":"first_token"}"# + "\n"
            : #"{"type":"error","error":{"type":"authentication_error","message":"Missing or unknown app token"}}"#
        let resp = HTTPURLResponse(url: request.url!, statusCode: Self.status, httpVersion: nil,
                                   headerFields: ["content-type": ok ? "application/x-ndjson" : "application/json"])!
        client?.urlProtocol(self, didReceive: resp, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(body.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

final class AnswerRouteTests: XCTestCase {
    private let server = URL(string: "https://server.test")!

    private func run(token: String, status: Int = 200) async -> (URLRequest?, Error?) {
        RouteStubProtocol.seen = []
        RouteStubProtocol.status = status
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [RouteStubProtocol.self]
        let p = ServerEngineProvider(config: .init(baseURL: server, auth: StaticToken(token)), session: URLSession(configuration: c))
        var error: Error?
        do {
            for try await _ in p.answer(AnswerRequest(pdf: Data([1]), documentTitle: "T", question: "Q")) {}
        } catch let e { error = e }
        return (RouteStubProtocol.seen.first, error)
    }

    // MARK: Precedence

    func testAppAttestWhereSupportedAndNoTokenWithIt() {
        XCTAssertEqual(AnswerRoute.resolve(attestSupported: true, devToken: "d", tokenOverride: "o", serverURL: server),
                       .server(proof: .appAttest, url: server), "a device attests: no token goes with it")
        XCTAssertEqual(AnswerRoute.resolve(attestSupported: true, devToken: nil, tokenOverride: nil, serverURL: server),
                       .server(proof: .appAttest, url: server), "a release build needs no token")
    }

    func testWithoutAppAttestDevTokenThenOverride() {
        XCTAssertEqual(AnswerRoute.resolve(attestSupported: false, devToken: "d", tokenOverride: "o", serverURL: server),
                       .server(proof: .token("d"), url: server))
        XCTAssertEqual(AnswerRoute.resolve(attestSupported: false, devToken: nil, tokenOverride: "o", serverURL: server),
                       .server(proof: .token("o"), url: server))
        XCTAssertEqual(AnswerRoute.resolve(attestSupported: false, devToken: "", tokenOverride: "o", serverURL: server),
                       .server(proof: .token("o"), url: server))
        XCTAssertNil(AnswerRoute.resolve(attestSupported: false, devToken: nil, tokenOverride: "", serverURL: server))
    }

    /// Release builds carry no token (#7): the build setting is forced empty and `ServerConfig` reads it only in
    /// Debug. Here (a Debug test build), the Info.plist key exists but is never a real token.
    func testInfoPlistCarriesNoLegacyAppToken() {
        XCTAssertNil(Bundle.main.object(forInfoDictionaryKey: "AckshuallyAppToken"), "the old key is gone")
    }

    func testTheServerAnswersThroughItsEngine() {
        let route = AnswerRoute.server(proof: .token("t"), url: server)
        XCTAssertTrue(route.provider(model: "claude-sonnet-5-5", auth: StaticToken("t")) is ServerEngineProvider)
    }

    func testDescriptionNeverContainsTheCredential() {
        XCTAssertFalse(AnswerRoute.server(proof: .token("ack_secret"), url: server).description.contains("ack_secret"))
    }

    func testBuiltInServerURLComesFromInfoPlist() {
        let s = Bundle.main.object(forInfoDictionaryKey: ServerConfig.urlKey) as? String
        XCTAssertEqual(s, "https://ackshually.badyass.xyz")
    }

    // MARK: Requests

    func testServerRouteAsksTheEngineWithTheSessionToken() async throws {
        let (req, _) = await run(token: "acks_fake")
        let r = try XCTUnwrap(req)
        XCTAssertEqual(r.url?.absoluteString, "https://server.test/v1/answer")
        XCTAssertEqual(r.value(forHTTPHeaderField: "authorization"), "Bearer acks_fake")
        XCTAssertNil(r.value(forHTTPHeaderField: "x-api-key"))
    }

    func testServer401BecomesSettingsMessage() async throws {
        let (_, error) = await run(token: "revoked", status: 401)
        let f = AnswerFailure(try XCTUnwrap(error), route: .server)
        XCTAssertTrue(f.opensSettings)
        XCTAssertTrue(f.message.contains("access token"), f.message)
        XCTAssertTrue(f.message.contains("Settings"), f.message)
    }

    // MARK: Messages

    private static func body(_ message: String) -> String {
        #"{"type":"error","error":{"type":"rate_limit_error","message":"\#(message)"}}"#
    }

    func testRateLimitAndDailyCapMessages() {
        let burst = AnswerFailure(ClaudeAPIError(status: 429, body: Self.body("Too many requests, try again shortly"), retryAfter: 20),
                                  route: .server)
        XCTAssertEqual(burst.message, "Too many questions at once. Try again in 20 seconds.")
        XCTAssertFalse(burst.opensSettings)

        let daily = AnswerFailure(ClaudeAPIError(status: 429, body: Self.body("Today's usage limit is reached, try again tomorrow")),
                                  route: .server)
        XCTAssertEqual(daily.message, "Today's question limit is reached. Try again tomorrow.")
        XCTAssertFalse(daily.opensSettings)

        let burstNoWait = AnswerFailure(ClaudeAPIError(status: 429, body: ""), route: .demo)
        XCTAssertEqual(burstNoWait.message, "Too many questions at once. Try again in a moment.")
    }

    func testOtherServerErrors() {
        XCTAssertEqual(AnswerFailure(ClaudeAPIError(status: 422, body: ""), route: .server).message,
                       "The server couldn't read this rulebook PDF.")
        XCTAssertEqual(AnswerFailure(ClaudeAPIError(status: 502, body: ""), route: .server).message,
                       "The server couldn't reach Claude. Try again in a moment.")
        XCTAssertEqual(AnswerFailure(URLError(.cannotConnectToHost), route: .server).message,
                       "Couldn't reach the ackshually server. Try again in a moment.")
        let refused = #"{"type":"error","error":{"type":"invalid_request_error","message":"model not allowed"}}"#
        XCTAssertEqual(AnswerFailure(ClaudeAPIError(status: 400, body: refused), route: .server).message,
                       "Something went wrong (HTTP 400): model not allowed")
    }
}
