"use client";

import Link from "next/link";
import { ArrowLeft, Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PRIZES } from "@/lib/shop";
import { buyPrize, useProgress } from "@/lib/progress";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

export default function ShopPage() {
  const { honey, prizes } = useProgress();

  function buy(id: string, cost: number, name: string) {
    if (buyPrize(id, cost)) {
      speak(`You bought the ${name}!`);
    } else {
      speak(`Not enough honey for the ${name}. You need ${cost} honey.`);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <ArrowLeft aria-hidden /> Back
          </Link>
        </Button>
        <span
          className="rounded-2xl bg-honey/15 px-5 py-2 text-2xl font-extrabold text-honey"
          aria-label={`You have ${honey} honey`}
        >
          🍯 {honey}
        </span>
      </div>

      <h1 className="mb-2 text-3xl font-extrabold">Honey Shop</h1>
      <p className="mb-6 text-lg text-muted-foreground">
        Spend the honey you earn from accurate answers on prizes for Dotty the bee.
      </p>

      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {PRIZES.map((prize) => {
          const owned = prizes.includes(prize.id);
          const affordable = honey >= prize.cost;
          return (
            <li key={prize.id}>
              <Card className={cn("h-full", owned && "border-green-500")}>
                <CardContent className="flex h-full flex-col items-center gap-2 p-4 text-center">
                  <span aria-hidden className="text-5xl">{prize.emoji}</span>
                  <h2 className="text-lg font-extrabold leading-tight">{prize.name}</h2>
                  <p className="flex-1 text-sm text-muted-foreground">{prize.description}</p>
                  {owned ? (
                    <span className="flex items-center gap-1 font-bold text-green-600">
                      <Check aria-hidden className="size-5" /> Owned
                    </span>
                  ) : (
                    <Button
                      className="w-full font-extrabold"
                      onClick={() => buy(prize.id, prize.cost, prize.name)}
                      disabled={!affordable}
                      aria-label={`Buy ${prize.name} for ${prize.cost} honey`}
                    >
                      {!affordable && <Lock aria-hidden className="size-4" />} 🍯 {prize.cost}
                    </Button>
                  )}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
