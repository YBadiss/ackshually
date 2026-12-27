/** A page of a made-up rulebook with a passage marked: what the product does, beside the sign-in form. */
export function SamplePage() {
  return () => (
    <div class="sample" aria-hidden="true" lang="en">
      <div class="paper">
        <h2>Items</h2>
        <p>Items are bought in phase 3 and stay in front of you. You may own any number of items, but only one of each kind.</p>
        <p>
          <b>Pump.</b> Once per round, move one energy between two of your plants.
        </p>
        <p>
          <b>Battery.</b> <mark>At the end of your turn, keep up to 2 unused energy.</mark> Place it on this card.
        </p>
        <p>Energy on a Battery can be spent in any later turn, like energy you have just bought.</p>
        <h2>End of turn</h2>
        <p>Energy left on your plants stays there. Discard all other unused energy to the supply.</p>
        <p>Then pass the first player marker to the left and refill the market from the bag.</p>
        <p>If the supply runs out, nobody buys energy until a player discards some.</p>
        <h2>Selling items</h2>
        <p>Items can’t be traded between players. You may return one to the box for half its price, rounded down.</p>
        <h2>Building plants</h2>
        <p>Pay the cost printed on the plant and place it in front of you. A plant built this round can’t be used until the next one.</p>
        <p>You may own up to four plants. To build a fifth, first return one to the box.</p>
      </div>
    </div>
  )
}
