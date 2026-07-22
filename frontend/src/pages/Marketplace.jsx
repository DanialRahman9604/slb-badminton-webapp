import React from 'react';
// Temporary placeholder until file is pasted into assets folder
const jerseyImg = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=500";

const ADMIN_WHATSAPP = "60123456789"; // Replace with your real phone number later

const MARKET_ITEMS = [
  {
    id: 1,
    name: "SLB Club Official Custom Jersey",
    description: "Sunday League Badminton authentic standard club gear.",
    basePrice: "RM 45.00 (Base Shopee)",
    printingPrice: "RM 25.00 (SDS Advance Sabah)",
    totalPrice: 70.00,
    image: jerseyImg
  }
];

export default function Marketplace() {
  const triggerAdminChat = (itemName) => {
    const baseText = `Hello Admin, I am highly interested in securing the [${itemName}]. Please provide sizing availability and order timelines.`;
    const encryptedText = encodeURIComponent(baseText);
    window.open(`https://wa.me/${ADMIN_WHATSAPP}?text=${encryptedText}`, '_blank');
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center gap-2 mb-8">
        <span className="text-2xl">🛍️</span>
        <h2 className="font-display text-2xl tracking-wide uppercase">Club Gear Marketplace</h2>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {MARKET_ITEMS.map(item => (
          <div key={item.id} className="modern-card overflow-hidden flex flex-col">
            <img src={item.image} alt={item.name} className="w-full h-64 object-cover" />
            <div className="p-5 flex flex-col flex-grow">
              <h3 className="font-display text-lg tracking-wide uppercase mb-1">{item.name}</h3>
              <p className="text-[var(--slb-muted)] text-xs mb-3 flex-grow">{item.description}</p>

              <div className="bg-white/[0.03] border border-white/10 p-3 rounded-lg text-xs text-[var(--slb-muted)] mb-4 space-y-1.5">
                <div className="flex justify-between"><span>📦 Base Supply</span><span className="text-[var(--slb-text)]">{item.basePrice}</span></div>
                <div className="flex justify-between"><span>🎨 Accents</span><span className="text-[var(--slb-text)]">{item.printingPrice}</span></div>
                <div className="flex justify-between font-bold pt-1.5 border-t border-white/10 mt-1.5">
                  <span className="text-[var(--slb-text)]">Combined Sum</span>
                  <span className="stat-figure">RM {item.totalPrice.toFixed(2)}</span>
                </div>
              </div>

              <button
                onClick={() => triggerAdminChat(item.name)}
                className="btn-primary w-full"
              >
                💬 Contact Admin via WhatsApp
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}