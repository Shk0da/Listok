package ru.listok.daily;
import java.time.*;

public final class PlanTest {
    static int checks;
    static void test(boolean result,String reason) {
        if(!result) throw new AssertionError(reason);
        checks++;
    }
    static void schedule(String now, int minute, int mask, String last, String expected) {
        ZonedDateTime z=ZonedDateTime.parse(now);
        ZonedDateTime answer=ZonedDateTime.parse(expected);
        long target=Plan.next(z,minute,mask,last);
        test(answer.toInstant().toEpochMilli()==target,"time: "+now+" -> "+expected);
        test(Plan.due(answer,target,minute,mask,last),"exact alarm");
        test(!Plan.due(answer.minusSeconds(1),target,minute,mask,last),"early");
        test(!Plan.due(answer,target,minute,mask,answer.toLocalDate().toString()),"duplicate");
        test(!Plan.due(answer.plusDays(1),target,minute,mask,last),"stale");
        test(!Plan.due(answer,target,minute,mask ^ 127,last),"wrong weekday");
    }
    public static void main(String[] args) {
        schedule("2026-12-21T08:59:59+03:00",540,127,"","2026-12-21T09:00+03:00");
        schedule("2026-12-21T09:00:00+03:00",540,127,"","2026-12-22T09:00+03:00");
        schedule("2026-12-21T08:00+03:00",540,127,"2026-12-21","2026-12-22T09:00+03:00");
        schedule("2026-12-25T22:00+03:00",450,31,"","2026-12-28T07:30+03:00");
        schedule("2026-12-27T09:05+03:00",540,64,"","2027-01-03T09:00+03:00");
        schedule("2026-12-31T23:59+03:00",0,127,"","2027-01-01T00:00+03:00");
        schedule("2026-03-29T01:30+01:00[Europe/Berlin]",150,127,"","2026-03-29T03:30+02:00[Europe/Berlin]");
        schedule("2026-10-25T00:00+02:00[Europe/Berlin]",150,127,"","2026-10-25T02:30+02:00[Europe/Berlin]");
        schedule("2028-02-28T10:23+03:00",495,2,"","2028-02-29T08:15+03:00");
        test(Plan.next(ZonedDateTime.now(),540,0,"")==0,"no days");
        test(!Plan.archived(null,"2026-12-22"),"unfinished");
        test(!Plan.archived("2026-12-21","2026-12-21"),"same day");
        test(Plan.archived("2026-12-21","2026-12-22"),"midnight");
        test(Plan.archived("2026-12-31","2027-01-01"),"new year");
        test(Plan.countLabel(11).endsWith(" дел"),"11");
        test(Plan.countLabel(21).endsWith(" дело"),"21");
        test(Plan.countLabel(23).endsWith(" дела"),"23");
        ZonedDateTime base=ZonedDateTime.parse("2026-12-21T08:30+03:00");
        for(int mask=1;mask<128;mask++)for(int day=0;day<7;day++){
            ZonedDateTime now=base.plusDays(day);
            int delta=0;
            while((mask & 1<<((delta+day)%7))==0)delta++;
            long when=Plan.next(now,540,mask,"");
            test(when==now.plusDays(delta).plusMinutes(30).toInstant().toEpochMilli(),"weekly mask "+mask);
            test(Plan.due(now.plusDays(delta).plusMinutes(52),when,540,mask,""),"inexact alarm");
        }
        System.out.println("PASS "+checks+" date and reminder checks");
    }
}
