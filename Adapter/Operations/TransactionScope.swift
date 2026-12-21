// A value refers to a slot of this synchronous call only. No persistent
// instance state, pointers into host storage or escaped Swift callbacks.
@_extern(wasm, module:"session", name:"literal")
private func literal(_ base: UnsafePointer<UInt8>, _ length: Int) -> Int32
@_extern(wasm, module:"session", name:"number")
private func number(_ n: Double) -> Int32
@_extern(wasm, module:"session", name:"numeric")
private func numeric(_ key:Int32) -> Double
@_extern(wasm, module:"session", name:"property")
private func property(_ key:Int32,_ field:Int32) -> Int32
@_extern(wasm, module:"session", name:"set")
private func assign(_ key:Int32,_ field:Int32,_ item:Int32)
@_extern(wasm, module:"session", name:"equal")
private func same(_ a:Int32,_ b:Int32) -> Int32
@_extern(wasm, module:"session", name:"object")
private func container(_ list:Int32) -> Int32
@_extern(wasm, module:"session", name:"execute")
private func execute(_ name:Int32,_ arguments:Int32,_ optional:Int32) -> Int32
@_extern(wasm, module:"session", name:"primitive")
private func primitive(_ name:Int32,_ arguments:Int32) -> Int32
@_extern(wasm, module:"session", name:"abort")
private func abortCall(_ reason:Int32)

@dynamicMemberLookup
struct Value: ExpressibleByStringLiteral, ExpressibleByIntegerLiteral, ExpressibleByBooleanLiteral, Equatable {
    let slot:Int32
    init(slot:Int32) { self.slot = slot }
    init(stringLiteral value: StaticString) { slot = literal(value.utf8Start,value.utf8CodeUnitCount) }
    init(_ n:Int) { slot = number(Double(n)) }
    init(_ n:Double) { slot = number(n) }
    init(integerLiteral value:Int) { self.init(value) }
    init(booleanLiteral value:Bool) { slot = value ? 3 : 2 }
    static var null:Self { Self(slot:0) }
    static var missing:Self { Self(slot:1) }
    static var list:Self { Self(slot:container(1)) }
    static func object(_ entries:(Self,Self)...) -> Self {
        let value = Self(slot:container(0))
        for (field,item) in entries {value[field] = item}
        return value
    }
    static func array(_ items:[Self]) -> Self {
        let list = Self.list
        for item in items {list.append(item)}
        return list
    }
    var exists:Bool {slot != 0 && slot != 1}
    var count:Int { self["length"].int }
    var double:Double { numeric(slot) }
    var int:Int {
        let n = double
        guard let exact = Int(exactly:n) else {fail("invalid_integer")}
        return exact
    }
    var json:Self { host("encode",self) }
    var decoded:Self { host("decode",self) }
    var first:Self { self[0] }
    func append(_ item:Self) { self[count] = item }
    subscript(_ key:Value) -> Self {
        get {Self(slot:property(slot,key.slot))}
        nonmutating set {assign(slot,key.slot,newValue.slot)}
    }
    subscript(_ index:Int) -> Self {
        get {self[Self(index)]}
        nonmutating set {self[Self(index)] = newValue}
    }
    subscript(dynamicMember field:String) -> Self {
        get { self[Self.name(field)] }
        nonmutating set { self[Self.name(field)] = newValue }
    }
    private static func name(_ text:String) -> Self {
        var copy = text
        return copy.withUTF8 { bytes in Self(slot:literal(bytes.baseAddress!,bytes.count)) }
    }
    static func == (lhs:Self,rhs:Self) -> Bool {same(lhs.slot,rhs.slot) != 0}
}

func fail(_ reason:Value) -> Never {
    abortCall(reason.slot)
    fatalError()
}

func host(_ name:Value,_ args:Value...) -> Value {
    Value(slot:primitive(name.slot,Value.array(args).slot))
}

@discardableResult
func query(_ operation:Command,_ values:Value...) -> Value {
    invoke(operation,Value.array(values))
}

@discardableResult
func invoke(_ operation:Command,_ arguments:Value) -> Value {
    Value(slot:execute(operation.binding.slot,arguments.slot,0))
}

/// Returns null only when the single relation has not been provisioned.
func queryIfInstalled(_ operation:Command,_ arguments:Value...) -> Value {
    Value(slot:execute(operation.binding.slot,Value.array(arguments).slot,1))
}
