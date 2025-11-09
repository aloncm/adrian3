import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { ShoppingCart, LogOut, Trash2, Heart } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  image_url: string;
}

interface CartItem {
  id: string;
  product_id: string;
  quantity: number;
  product: Product;
}

export function BuyerPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showPayment, setShowPayment] = useState(false);
  const [paypalCode, setPaypalCode] = useState('');

  useEffect(() => {
    fetchProducts();
    fetchCart();
  }, []);

  const fetchProducts = async () => {
    const { data, error } = await supabase.from('products').select('*');
    if (error) console.error(error);
    else setProducts(data || []);
    setLoading(false);
  };

  const fetchCart = async () => {
    const { data, error } = await supabase
      .from('cart_items')
      .select('*, product:products(*)')
      .order('created_at', { ascending: false });
    if (error) console.error(error);
    else setCart(data || []);
  };

  const addToCart = async (productId: string) => {
    try {
      const existing = cart.find((item) => item.product_id === productId);
      if (existing) {
        const { error } = await supabase
          .from('cart_items')
          .update({ quantity: existing.quantity + 1 })
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('cart_items')
          .insert([{ product_id: productId, quantity: 1 }]);
        if (error) throw error;
      }
      await fetchCart();
    } catch (error) {
      console.error('Error adding to cart:', error);
    }
  };

  const updateQuantity = async (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      await removeFromCart(cartItemId);
      return;
    }
    const { error } = await supabase
      .from('cart_items')
      .update({ quantity })
      .eq('id', cartItemId);
    if (error) console.error(error);
    else await fetchCart();
  };

  const removeFromCart = async (cartItemId: string) => {
    const { error } = await supabase.from('cart_items').delete().eq('id', cartItemId);
    if (error) console.error(error);
    else await fetchCart();
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      alert('El carrito está vacío');
      return;
    }

    try {
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([{ total_price: cartTotal, status: 'pending' }])
        .select()
        .maybeSingle();

      if (orderError) throw orderError;

      for (const item of cart) {
        const { error: itemError } = await supabase
          .from('order_items')
          .insert([
            {
              order_id: order.id,
              product_id: item.product_id,
              quantity: item.quantity,
              price: item.product.price,
            },
          ]);
        if (itemError) throw itemError;
      }

      setShowPayment(true);
    } catch (error) {
      console.error('Error creating order:', error);
      alert('Error al crear la orden');
    }
  };

  const processPayment = async () => {
    if (!paypalCode) {
      alert('Ingresa el código de PayPal');
      return;
    }

    try {
      const { data: orders, error } = await supabase
        .from('orders')
        .select('id')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      if (orders) {
        await supabase
          .from('orders')
          .update({ status: 'paid', payment_id: paypalCode })
          .eq('id', orders.id);
      }

      alert('Pago procesado correctamente. Orden confirmada!');
      setShowPayment(false);
      setPaypalCode('');

      for (const item of cart) {
        await removeFromCart(item.id);
      }
      await fetchCart();
      setShowCart(false);
    } catch (error) {
      console.error('Error processing payment:', error);
      alert('Error al procesar el pago');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-500 mx-auto mb-4"></div>
          <p>Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-orange-50">
      <nav className="sticky top-0 z-40 bg-white shadow-lg border-b-4 border-yellow-400">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
            DulceMercado
          </h1>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowCart(!showCart)}
              className="relative bg-yellow-400 hover:bg-yellow-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition font-semibold"
            >
              <ShoppingCart className="w-5 h-5" />
              Carrito
              {cart.length > 0 && (
                <span className="absolute top-0 right-0 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold transform translate-x-2 -translate-y-2">
                  {cart.length}
                </span>
              )}
            </button>
            <button
              onClick={handleLogout}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              Salir
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-4">
        {showCart ? (
          <div className="bg-white rounded-lg shadow-xl p-6 border-2 border-yellow-400">
            <h2 className="text-3xl font-bold mb-6 text-gray-900">Mi Carrito de Compras</h2>
            {cart.length === 0 ? (
              <div className="text-center py-12">
                <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">Tu carrito está vacío</p>
              </div>
            ) : (
              <>
                <div className="space-y-4 mb-8">
                  {cart.map((item) => (
                    <div key={item.id} className="flex gap-4 p-4 border border-gray-200 rounded-lg hover:border-yellow-400 transition">
                      {item.product.image_url && (
                        <img
                          src={item.product.image_url}
                          alt={item.product.name}
                          className="w-24 h-24 object-cover rounded-lg"
                        />
                      )}
                      <div className="flex-1">
                        <h3 className="font-bold text-lg text-gray-900">{item.product.name}</h3>
                        <p className="text-yellow-600 font-semibold">${item.product.price}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="px-2 py-1 bg-gray-200 rounded hover:bg-gray-300"
                        >
                          -
                        </button>
                        <span className="px-4 font-bold">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="px-2 py-1 bg-gray-200 rounded hover:bg-gray-300"
                        >
                          +
                        </button>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-lg transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="border-t-2 border-gray-200 pt-4 mb-6">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-xl font-bold">Total:</span>
                    <span className="text-3xl font-bold text-yellow-500">${cartTotal.toFixed(2)}</span>
                  </div>
                </div>

                {!showPayment ? (
                  <button
                    onClick={handleCheckout}
                    className="w-full bg-gradient-to-r from-yellow-400 to-orange-400 text-white font-bold py-4 rounded-lg hover:shadow-lg transition text-lg"
                  >
                    Proceder a Pago (PayPal)
                  </button>
                ) : (
                  <div className="bg-blue-50 p-6 rounded-lg border-2 border-blue-300">
                    <h3 className="text-xl font-bold mb-4 text-blue-900">Pago con PayPal</h3>
                    <p className="text-sm text-blue-800 mb-4">
                      Para este demo, ingresa cualquier código. En producción se integraría PayPal real.
                    </p>
                    <input
                      type="text"
                      placeholder="Código de transacción PayPal"
                      value={paypalCode}
                      onChange={(e) => setPaypalCode(e.target.value)}
                      className="w-full px-4 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 mb-4"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={processPayment}
                        className="flex-1 bg-green-500 hover:bg-green-600 text-white font-bold py-2 rounded-lg transition"
                      >
                        Completar Pago
                      </button>
                      <button
                        onClick={() => setShowPayment(false)}
                        className="flex-1 bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 rounded-lg transition"
                      >
                        Volver
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            <h2 className="text-3xl font-bold mb-6 text-gray-900">Catálogo de Dulces</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <div key={product.id} className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition border border-gray-100 group">
                  {product.image_url && (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-48 object-cover bg-gray-100 group-hover:scale-105 transition"
                    />
                  )}
                  <div className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <h3 className="font-bold text-lg text-gray-900">{product.name}</h3>
                        <p className="text-sm text-yellow-600 font-semibold">{product.category}</p>
                      </div>
                      <button
                        onClick={() => setFavorites(prev => {
                          const newFav = new Set(prev);
                          if (newFav.has(product.id)) newFav.delete(product.id);
                          else newFav.add(product.id);
                          return newFav;
                        })}
                        className="text-xl transition"
                      >
                        <Heart className={`w-6 h-6 ${favorites.has(product.id) ? 'fill-red-500 text-red-500' : 'text-gray-300'}`} />
                      </button>
                    </div>
                    <p className="text-gray-600 text-sm mb-3 line-clamp-2">{product.description}</p>
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-2xl font-bold text-yellow-500">${product.price}</span>
                      <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                        product.stock > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {product.stock > 0 ? 'Disponible' : 'Agotado'}
                      </span>
                    </div>
                    <button
                      onClick={() => addToCart(product.id)}
                      disabled={product.stock === 0}
                      className="w-full bg-gradient-to-r from-yellow-400 to-orange-400 text-white font-bold py-2 rounded-lg hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      Agregar al carrito
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
