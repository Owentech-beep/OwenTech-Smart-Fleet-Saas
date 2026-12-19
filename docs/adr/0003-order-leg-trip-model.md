# ADR 0003. Order, unit, leg, trip and stop model

**Status:** Accepted by the lead agent, 19 Dec 2026. Owen may reverse it before M3 starts.

## Context

PRD §5.4 gives a shipment a single lifecycle and assigns it directly to a vehicle and driver. Review 01 showed that container haulage breaks this:

- One booking often covers several containers that move on different days and trucks.
- One container makes several moves: an import goes terminal → customer → empty depot, often on different trucks.
- One truck run can serve several moves, such as an interlink carrying two 20-foot containers for two customers.

## Decision

- **Order** is the customer's request. Users see it as a "Shipment" and it is the billing unit (pending Q1).
- **Order unit** is one container or cargo line on the order.
- **Leg** is one move of one unit from A to B. Legs are generated from the order type and can be edited.
- **Trip** is one driver and one combination (power unit plus 0 to 2 trailers) running ordered **Stops**. A stop picks up or drops any number of legs.
- Order status is rolled up from its legs and never set by hand, except Confirmed, On hold, Cancelled and Closed.
- POD is captured per drop at a stop.

## Consequences

- A simple single-drop delivery is one order, one unit, one leg and one trip. The UI collapses these into a single form, so simple work stays simple.
- The empty-return leg of an import can be proposed automatically when the delivery leg completes.
- Reports count on-time delivery per leg; plan limits count per order.
- The prototype still shows the simplified one-shipment-one-trip view. It was built before this decision and is a design artifact, not the data model.
