export function Ambient() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-40 -top-48 h-[36rem] w-[36rem] animate-drift rounded-full bg-[radial-gradient(circle_at_center,rgba(255,154,70,0.28),rgba(255,154,70,0)_62%)] blur-2xl" />
      <div className="absolute -right-32 top-24 h-[30rem] w-[30rem] animate-driftSlow rounded-full bg-[radial-gradient(circle_at_center,rgba(255,217,180,0.42),rgba(255,217,180,0)_65%)] blur-2xl" />
      <div className="absolute bottom-[-14rem] left-1/3 h-[28rem] w-[28rem] animate-drift rounded-full bg-[radial-gradient(circle_at_center,rgba(255,190,128,0.18),rgba(255,190,128,0)_65%)] blur-3xl" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,255,255,0)_0%,rgba(255,255,255,0.55)_55%,rgba(255,255,255,0.9)_100%)]" />
    </div>
  );
}
