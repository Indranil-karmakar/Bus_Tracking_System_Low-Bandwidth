import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

export default function PublicLanding() {
  const [expandedCard, setExpandedCard] = useState(null);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0 },
  };

  // Email sending removed. Contact form has been deleted.
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-100 via-blue-200 to-indigo-500 light:from-slate-900 light:via-light-blue-600 dark:to-indigo-900 pt-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          {/* Animated blobs with responsive light colors */}
          <div className="absolute -top-24 -left-24 h-48 sm:h-72 w-48 sm:w-72 rounded-full bg-gradient-to-br from-indigo-200/40 to-blue-300/40 blur-2xl sm:blur-3xl animate-pulse" />
          <div className="absolute -bottom-24 -right-20 h-56 sm:h-80 w-56 sm:w-80 rounded-full bg-gradient-to-br from-purple-200/40 to-pink-300/40 blur-2xl sm:blur-3xl animate-pulse" />
          <div className="absolute top-1/2 left-1/4 h-32 sm:h-48 w-32 sm:w-48 rounded-full bg-gradient-to-br from-cyan-200/30 to-teal-300/30 blur-xl sm:blur-2xl animate-pulse" />
          <div className="absolute top-1/3 right-1/3 h-24 sm:h-40 w-24 sm:w-40 rounded-full bg-gradient-to-br from-emerald-200/30 to-green-300/30 blur-lg sm:blur-xl animate-pulse" />
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 pb-8 sm:pt-12 sm:pb-10 md:pt-16 md:pb-16">
          <div className="grid items-center gap-8 sm:gap-10 lg:gap-12 xl:gap-16 md:grid-cols-2">
            <motion.div
              className="text-center md:text-left"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <motion.h1
                className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent leading-tight"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05, duration: 0.6 }}
              >
                Real‑time Bus Tracking
              </motion.h1>
              <motion.p
                className="mt-4 sm:mt-6 text-base sm:text-lg md:text-xl lg:text-2xl text-gray-600 max-w-2xl mx-auto md:mx-0 leading-relaxed"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.6 }}
              >
                Track buses live, plan smarter routes, and travel with
                confidence.
              </motion.p>
              <motion.div
                className="mt-6 sm:mt-8 lg:mt-10 flex flex-col sm:flex-row justify-center md:justify-start gap-3 sm:gap-4 lg:gap-6"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.6 }}
              >
                <Link
                  to="/signup"
                  className="px-6 sm:px-8 py-3 sm:py-4 rounded-xl bg-indigo-600 text-white font-semibold shadow-sm hover:bg-indigo-700 transition will-change-transform hover:-translate-y-0.5 text-center text-sm sm:text-base lg:text-lg"
                >
                  Get Started
                </Link>
                <Link
                  to="/login"
                  className="px-6 sm:px-8 py-3 sm:py-4 rounded-xl bg-white text-indigo-700 ring-1 ring-indigo-200 font-semibold hover:bg-indigo-50 transition will-change-transform hover:-translate-y-0.5 text-center text-sm sm:text-base lg:text-lg"
                >
                  Log In
                </Link>
              </motion.div>
            </motion.div>

            {/* Simple Icon Illustration */}
            <div className="relative order-first md:order-last flex items-center justify-center">
              <div className="relative mx-auto h-48 sm:h-64 w-full max-w-sm sm:max-w-md md:h-72 flex items-center justify-center">
                <div className="text-8xl sm:text-9xl md:text-[10rem] opacity-20">
                  🚌
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 md:pb-20">
        {/* Subtle background pattern */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-50"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(99,102,241,0.05),transparent_50%)]"></div>
        <div className="relative text-center mb-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            Our Features
          </h2>
          <p className="mt-2 text-sm sm:text-base text-gray-600">
            Everything you need for a seamless commute.
          </p>
        </div>
        <motion.div
          className="relative grid gap-4 sm:gap-6 lg:gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          {[
            {
              icon: "🛰️",
              title: "Live Location Tracking",
              desc: "See your bus move in real time on the map.",
              id: 1,
            },
            {
              icon: "⏱️",
              title: "Accurate ETAs",
              desc: "Know exactly when it arrives so you can leave on time.",
              id: 2,
            },
            {
              icon: "✨",
              title: "Easy to Use",
              desc: "No clutter — just the essentials that help you ride.",
              id: 3,
            },
          ].map((card) => (
            <motion.button
              key={card.id}
              type="button"
              variants={itemVariants}
              onClick={() =>
                setExpandedCard(expandedCard === card.id ? null : card.id)
              }
              className={`text-left rounded-2xl border-2 bg-gradient-to-br from-white to-gray-50 p-6 sm:p-8 shadow-lg transition-all duration-300 will-change-transform hover:-translate-y-1 hover:shadow-2xl ${
                expandedCard === card.id
                  ? "ring-4 ring-indigo-400 shadow-2xl"
                  : ""
              } ${
                card.id === 1
                  ? "border-blue-300 hover:shadow-blue-200/50"
                  : card.id === 2
                  ? "border-purple-300 hover:shadow-purple-200/50"
                  : "border-pink-300 hover:shadow-pink-200/50"
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.99 }}
            >
              <div className="text-2xl sm:text-3xl">{card.icon}</div>
              <h3 className="mt-3 text-base sm:text-lg font-semibold text-indigo-700">
                {card.title}
              </h3>
              <p className="mt-2 text-sm text-gray-600">{card.desc}</p>
              {expandedCard === card.id && (
                <div className="mt-3 text-sm text-gray-600">
                  Get detailed stop info, refresh rates, and route insights to
                  plan perfectly.
                </div>
              )}
            </motion.button>
          ))}
        </motion.div>
      </section>

      {/* How It Works */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20 md:pb-24">
        {/* Subtle background gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-50/30 to-transparent"></div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.03),transparent_70%)]"></div>
        <h2 className="relative text-xl sm:text-2xl md:text-3xl font-bold text-indigo-700 text-center md:text-left">
          How it works
        </h2>
        <div className="relative mt-6 sm:mt-8 grid gap-4 sm:gap-6 lg:gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
          <div className="rounded-xl bg-gradient-to-br from-blue-50 to-blue-100 p-6 sm:p-8 shadow-lg border-2 border-blue-200 hover:shadow-blue-200/50 transition-all duration-300 hover:-translate-y-1">
            <div className="text-blue-600 font-bold text-sm sm:text-base">
              Step 1
            </div>
            <h3 className="mt-2 font-bold text-sm sm:text-base text-blue-800">
              Pick your route
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-blue-700">
              Choose your bus line or stop to get started.
            </p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-purple-50 to-purple-100 p-6 sm:p-8 shadow-lg border-2 border-purple-200 hover:shadow-purple-200/50 transition-all duration-300 hover:-translate-y-1">
            <div className="text-purple-600 font-bold text-sm sm:text-base">
              Step 2
            </div>
            <h3 className="mt-2 font-bold text-sm sm:text-base text-purple-800">
              See the bus live
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-purple-700">
              Watch its real‑time location and updated ETA.
            </p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-pink-50 to-pink-100 p-6 sm:p-8 shadow-lg border-2 border-pink-200 hover:shadow-pink-200/50 transition-all duration-300 hover:-translate-y-1 sm:col-span-2 md:col-span-1">
            <div className="text-pink-600 font-bold text-sm sm:text-base">
              Step 3
            </div>
            <h3 className="mt-2 font-bold text-sm sm:text-base text-pink-800">
              Travel with confidence
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-pink-700">
              Head out at the perfect moment and never miss it.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative bg-gradient-to-r from-white/70 via-slate-50/80 to-white/70 backdrop-blur-sm">
        {/* Subtle pattern overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(99,102,241,0.02),transparent_50%)]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_75%,rgba(168,85,247,0.02),transparent_50%)]"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-14 md:py-16 grid gap-8 sm:gap-10 lg:gap-12 md:grid-cols-2">
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-indigo-700">
              About
            </h3>
            <p className="mt-3 text-sm sm:text-base text-gray-600 leading-relaxed">
              Our Real-time Bus Tracking platform helps commuters save time with
              live tracking and accurate ETAs. Designed for students,
              professionals, and travelers, our goal is to make every journey
              smooth and stress-free.
            </p>
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-indigo-700">
              Get in touch
            </h3>
            <p className="mt-4 text-sm sm:text-base text-gray-600 leading-relaxed">
              Email support has been disabled. For assistance, please log in and
              use in‑app help.
            </p>
            <div className="mt-4">
              <Link
                to="/login"
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-white text-indigo-700 ring-1 ring-indigo-200 font-semibold hover:bg-indigo-50 transition text-sm sm:text-base"
              >
                Log In
              </Link>
            </div>
          </div>
        </div>
        <div className="relative border-t border-gray-100 py-4 sm:py-6 text-center text-xs sm:text-sm text-gray-500">
          © {new Date().getFullYear()} BusTrack. All rights reserved.
        </div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 sm:py-8 text-xs sm:text-sm text-gray-500 flex flex-col sm:flex-row gap-2 sm:gap-3 md:gap-6 lg:gap-8 items-center justify-center">
          <Link to="#" className="hover:text-indigo-600">
            About
          </Link>
          <span className="hidden sm:inline text-gray-300">|</span>
          <Link to="#" className="hover:text-indigo-600">
            Contact
          </Link>
          <span className="hidden sm:inline text-gray-300">|</span>
          <Link to="#" className="hover:text-indigo-600">
            Terms
          </Link>
          <span className="hidden sm:inline text-gray-300">|</span>
          <Link to="#" className="hover:text-indigo-600">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}



